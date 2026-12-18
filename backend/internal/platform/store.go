// Package platform implements the authenticated CIVORA PostgreSQL data boundary.
package platform

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"embed"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"os"
	"reflect"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/stdlib"
)

//go:embed migrations/*.sql
var schema embed.FS

// DatabaseURL reads a DSN from one source only. Never include its value in logs.
func DatabaseURL() (string, error) {
	env, file := strings.TrimSpace(os.Getenv("DATABASE_URL")), strings.TrimSpace(os.Getenv("DATABASE_URL_FILE"))
	if env != "" && file != "" {
		return "", errors.New("configure only one of DATABASE_URL and DATABASE_URL_FILE")
	}
	if file != "" {
		raw, err := os.ReadFile(file)
		if err != nil {
			return "", errors.New("cannot read DATABASE_URL_FILE")
		}
		env = strings.TrimSpace(string(raw))
	}
	if env == "" {
		return "", errors.New("set DATABASE_URL_FILE or DATABASE_URL")
	}
	return env, nil
}

type Store struct{ db *sql.DB }
type Tx struct {
	ctx      context.Context
	sql      *sql.Tx
	writable bool
}

func OpenStore(ctx context.Context, dsn string) (*Store, error) {
	if strings.TrimSpace(dsn) == "" {
		return nil, errors.New("PostgreSQL DSN required")
	}
	cfg, err := pgx.ParseConfig(dsn)
	if err != nil {
		return nil, errors.New("invalid PostgreSQL connection configuration")
	}
	if cfg.ConnectTimeout == 0 {
		cfg.ConnectTimeout = 5 * time.Second
	}
	cfg.RuntimeParams["application_name"] = "civora"
	cfg.RuntimeParams["statement_timeout"] = "20000"
	cfg.RuntimeParams["idle_in_transaction_session_timeout"] = "20000"
	cfg.RuntimeParams["lock_timeout"] = "10000"
	db := stdlib.OpenDB(*cfg)
	db.SetMaxOpenConns(12)
	db.SetMaxIdleConns(4)
	db.SetConnMaxIdleTime(5 * time.Minute)
	db.SetConnMaxLifetime(30 * time.Minute)
	s := &Store{db: db}
	if err = s.migrate(ctx); err != nil {
		db.Close()
		return nil, err
	}
	return s, nil
}
func (s *Store) Close() error                   { return s.db.Close() }
func (s *Store) Ping(ctx context.Context) error { return s.db.PingContext(ctx) }

func (s *Store) migrate(ctx context.Context) error {
	tx, err := s.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if _, err = tx.ExecContext(ctx, `SELECT pg_advisory_xact_lock(1128879695,1)`); err != nil {
		return err
	}
	if _, err = tx.ExecContext(ctx, `CREATE TABLE IF NOT EXISTS civora_migrations (version text PRIMARY KEY, sha256 text NOT NULL, applied_at timestamptz NOT NULL DEFAULT now())`); err != nil {
		return err
	}
	files, err := schema.ReadDir("migrations")
	if err != nil {
		return err
	}
	for _, file := range files {
		version := file.Name()
		raw, err := schema.ReadFile("migrations/" + version)
		if err != nil {
			return err
		}
		hash := fmt.Sprintf("%x", sha256.Sum256(raw))
		var prev string
		err = tx.QueryRowContext(ctx, "SELECT sha256 FROM civora_migrations WHERE version=$1", version).Scan(&prev)
		if err == nil {
			if prev != hash {
				return fmt.Errorf("migration checksum mismatch: %s", version)
			}
			continue
		}
		if !errors.Is(err, sql.ErrNoRows) {
			return err
		}
		if _, err = tx.ExecContext(ctx, string(raw)); err != nil {
			return fmt.Errorf("migration %s: %w", version, err)
		}
		if _, err = tx.ExecContext(ctx, "INSERT INTO civora_migrations(version,sha256) VALUES ($1,$2)", version, hash); err != nil {
			return err
		}
	}
	var count int
	if err = tx.QueryRowContext(ctx, "SELECT COUNT(*) FROM civora_migrations").Scan(&count); err != nil {
		return err
	}
	if count != len(files) {
		return errors.New("database has migrations not recognized by this version")
	}
	return tx.Commit()
}

func (s *Store) View(fn func(*Tx) error) error   { return s.ViewContext(context.Background(), fn) }
func (s *Store) Update(fn func(*Tx) error) error { return s.UpdateContext(context.Background(), fn) }
func (s *Store) ViewContext(ctx context.Context, fn func(*Tx) error) error {
	return s.transact(ctx, false, fn)
}
func (s *Store) UpdateContext(ctx context.Context, fn func(*Tx) error) error {
	return s.transact(ctx, true, fn)
}
func (s *Store) transact(parent context.Context, write bool, fn func(*Tx) error) error {
	ctx, cancel := context.WithTimeout(parent, 22*time.Second)
	defer cancel()
	opts := &sql.TxOptions{Isolation: sql.LevelRepeatableRead, ReadOnly: true}
	// READ COMMITTED sees the last successful writer after acquiring the lock.
	// The transaction lock prevents lost updates across processes, not just goroutines.
	if write {
		opts = &sql.TxOptions{Isolation: sql.LevelReadCommitted}
	}
	tx, err := s.db.BeginTx(ctx, opts)
	if err != nil {
		return err
	}
	defer tx.Rollback()
	if write {
		if _, err = tx.ExecContext(ctx, "SELECT pg_advisory_xact_lock(1128879695,2)"); err != nil {
			return err
		}
	}
	if err = fn(&Tx{ctx: ctx, sql: tx, writable: write}); err != nil {
		return err
	}
	return tx.Commit()
}

func (tx *Tx) Get(bucket, key string, out any) (bool, error) {
	if bucket == "users" {
		u, err := scanUser(tx.sql.QueryRowContext(tx.ctx, `SELECT `+userCols+` FROM civora_users WHERE id=$1 AND enabled`, key))
		if errors.Is(err, sql.ErrNoRows) {
			return false, nil
		}
		if err != nil {
			return false, err
		}
		b, err := json.Marshal(u)
		if err != nil {
			return false, err
		}
		return true, json.Unmarshal(b, out)
	}
	var raw []byte
	err := tx.sql.QueryRowContext(tx.ctx, "SELECT body FROM civora_records WHERE bucket=$1 AND record_key=$2", bucket, key).Scan(&raw)
	if errors.Is(err, sql.ErrNoRows) {
		return false, nil
	}
	if err != nil {
		return false, err
	}
	return true, json.Unmarshal(raw, out)
}

var errReadOnly = errors.New("read only transaction or reserved bucket")

func (tx *Tx) Put(bucket, key string, value any) error {
	if !tx.writable || bucket == "users" {
		return errReadOnly
	}
	raw, err := json.Marshal(value)
	if err != nil {
		return err
	}
	if len(raw) > 16<<20 {
		return errors.New("record exceeds 16 MiB")
	}
	_, err = tx.sql.ExecContext(tx.ctx, `INSERT INTO civora_records(bucket,record_key,body) VALUES($1,$2,$3::jsonb)
 ON CONFLICT(bucket,record_key) DO UPDATE SET body=excluded.body, revision=civora_records.revision+1,updated_at=now()`, bucket, key, string(raw))
	return err
}
func (tx *Tx) Delete(bucket, key string) error {
	if !tx.writable || bucket == "users" {
		return errReadOnly
	}
	_, err := tx.sql.ExecContext(tx.ctx, "DELETE FROM civora_records WHERE bucket=$1 AND record_key=$2", bucket, key)
	return err
}

// List requires a pointer to a slice. Decoding one row at a time avoids building
// a second full JSON representation of a queue in memory.
func (tx *Tx) List(bucket string, out any) error {
	v := reflect.ValueOf(out)
	if v.Kind() != reflect.Pointer || v.IsNil() || v.Elem().Kind() != reflect.Slice {
		return errors.New("List: expected pointer to slice")
	}
	if bucket == "users" {
		users, err := tx.Users()
		if err != nil {
			return err
		}
		b, err := json.Marshal(users)
		if err != nil {
			return err
		}
		return json.Unmarshal(b, out)
	}
	rows, err := tx.sql.QueryContext(tx.ctx, "SELECT body FROM civora_records WHERE bucket=$1 ORDER BY record_key", bucket)
	if err != nil {
		return err
	}
	defer rows.Close()
	s := reflect.MakeSlice(v.Elem().Type(), 0, 0)
	for rows.Next() {
		var raw []byte
		if err = rows.Scan(&raw); err != nil {
			return err
		}
		item := reflect.New(s.Type().Elem())
		if err = json.Unmarshal(raw, item.Interface()); err != nil {
			return err
		}
		s = reflect.Append(s, item.Elem())
	}
	if err = rows.Err(); err != nil {
		return err
	}
	v.Elem().Set(s)
	return nil
}

// NewID uses 128 random bits; callers choose a meaningful prefix.
func NewID(prefix string) string {
	var b [16]byte
	rand.Read(b[:])
	return prefix + hex.EncodeToString(b[:])
}
