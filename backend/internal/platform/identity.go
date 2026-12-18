package platform

import (
	"crypto/rand"
	"crypto/subtle"
	"database/sql"
	"encoding/base64"
	"errors"
	"regexp"
	"strings"
	"unicode"
	"unicode/utf8"

	"github.com/jackc/pgx/v5/pgconn"
	"golang.org/x/crypto/argon2"
)

type User struct {
	ID          string `json:"id"`
	Username    string `json:"username"`
	DisplayName string `json:"displayName"`
	Role        string `json:"role"`
	AgencyID    string `json:"agencyId"`
	District    string `json:"district"`
}

const userCols = "id, username, display_name, role, agency_id, district"

type scanner interface{ Scan(...any) error }

func scanUser(r scanner) (User, error) {
	var u User
	err := r.Scan(&u.ID, &u.Username, &u.DisplayName, &u.Role, &u.AgencyID, &u.District)
	return u, err
}
func (tx *Tx) Users() ([]User, error) {
	rows, err := tx.sql.QueryContext(tx.ctx, "SELECT "+userCols+" FROM civora_users WHERE enabled ORDER BY id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	items := []User{}
	for rows.Next() {
		u, err := scanUser(rows)
		if err != nil {
			return nil, err
		}
		items = append(items, u)
	}
	return items, rows.Err()
}

var usernamePattern = regexp.MustCompile(`^[a-z0-9][a-z0-9._-]{2,59}$`)
var agencyPattern = regexp.MustCompile(`^(dpu|dishub|dlh|disperkim|disdukcapil|dinkes|bapenda|dpmptsp)$`)
var errConflict = errors.New("nama pengguna tidak tersedia")
var errInvalid = errors.New("nama pengguna, nama tampilan, peran atau wilayah tidak valid")
var errPassword = errors.New("kata sandi minimal 12 karakter, maksimal 128 byte dan bukan hanya spasi")
var errAccount = errors.New("akun tidak ditemukan")

func cleanUsername(v string) string { return strings.ToLower(strings.TrimSpace(v)) }
func goodText(v string, min int) bool {
	n := utf8.RuneCountInString(v)
	return utf8.ValidString(v) && n >= min && n <= 100 && strings.IndexFunc(v, unicode.IsControl) < 0
}
func validPassword(v string) bool {
	return utf8.RuneCountInString(v) >= 12 && len(v) <= 128 && strings.TrimSpace(v) != "" && utf8.ValidString(v)
}
func prepareUser(u User) (User, error) {
	u.ID = NewID("usr-")
	u.Username = cleanUsername(u.Username)
	u.DisplayName = strings.TrimSpace(u.DisplayName)
	u.District = strings.TrimSpace(u.District)
	if !usernamePattern.MatchString(u.Username) || !goodText(u.DisplayName, 2) || !goodText(u.District, 0) {
		return User{}, errInvalid
	}
	switch u.Role {
	case "warga", "komunitas", "admin":
		if u.AgencyID != "" {
			return User{}, errInvalid
		}
	case "petugas":
		if !agencyPattern.MatchString(u.AgencyID) {
			return User{}, errInvalid
		}
	default:
		return User{}, errInvalid
	}
	return u, nil
}

const hashPrefix = "$argon2id$v=19$m=65536,t=3,p=1$"

// Bound memory used by concurrent account operations to two hash jobs per process.
var hashSlots = make(chan struct{}, 2)

func derive(password string, salt []byte) []byte {
	hashSlots <- struct{}{}
	defer func() { <-hashSlots }()
	return argon2.IDKey([]byte(password), salt, 3, 64*1024, 1, 32)
}
func hashPassword(password string) string {
	var salt [16]byte
	rand.Read(salt[:])
	enc := base64.RawStdEncoding
	return hashPrefix + enc.EncodeToString(salt[:]) + "$" + enc.EncodeToString(derive(password, salt[:]))
}
func verifyPassword(stored, password string) bool {
	ok := strings.HasPrefix(stored, hashPrefix)
	s, digest, sep := strings.Cut(strings.TrimPrefix(stored, hashPrefix), "$")
	salt, e1 := base64.RawStdEncoding.DecodeString(s)
	want, e2 := base64.RawStdEncoding.DecodeString(digest)
	if !ok || !sep || e1 != nil || e2 != nil || len(salt) != 16 || len(want) != 32 {
		// Run the same derivation for unknown or disabled users.
		derive(password, make([]byte, 16))
		return false
	}
	return subtle.ConstantTimeCompare(derive(password, salt), want) == 1
}
func (tx *Tx) insertUser(u User, encoded string) error {
	_, err := tx.sql.ExecContext(tx.ctx, `INSERT INTO civora_users(id,username,display_name,role,agency_id,district,password_hash)
 VALUES($1,$2,$3,$4,$5,$6,$7)`, u.ID, u.Username, u.DisplayName, u.Role, u.AgencyID, u.District, encoded)
	var pgErr *pgconn.PgError
	if errors.As(err, &pgErr) && pgErr.Code == "23505" {
		return errConflict
	}
	return err
}
func (a *App) CreateUser(user User, password string) (User, error) {
	u, err := prepareUser(user)
	if err != nil {
		return User{}, err
	}
	if !validPassword(password) {
		return User{}, errPassword
	}
	encoded := hashPassword(password)
	if err = a.Store.Update(func(tx *Tx) error { return tx.insertUser(u, encoded) }); err != nil {
		return User{}, err
	}
	return u, nil
}
func (a *App) SetEnabled(username string, enabled bool) error {
	return a.resetAccount(username, "UPDATE civora_users SET enabled=$2,updated_at=now() WHERE username=$1 RETURNING id", enabled)
}
func (a *App) ResetPassword(username, password string) error {
	if !validPassword(password) {
		return errPassword
	}
	return a.resetAccount(username, "UPDATE civora_users SET password_hash=$2,updated_at=now() WHERE username=$1 RETURNING id", hashPassword(password))
}
func (a *App) resetAccount(username, query string, value any) error {
	return a.Store.Update(func(tx *Tx) error {
		var id string
		err := tx.sql.QueryRowContext(tx.ctx, query, cleanUsername(username), value).Scan(&id)
		if errors.Is(err, sql.ErrNoRows) {
			return errAccount
		}
		if err != nil {
			return err
		}
		_, err = tx.sql.ExecContext(tx.ctx, "DELETE FROM civora_sessions WHERE user_id=$1", id)
		return err
	})
}
