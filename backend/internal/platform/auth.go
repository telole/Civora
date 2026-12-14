package platform

import (
	"context"
	"crypto/rand"
	"crypto/sha256"
	"database/sql"
	"encoding/base64"
	"errors"
	"net"
	"net/http"
	"strconv"
	"strings"
	"time"
)

const sessionLife = 12 * time.Hour
const cookieName = "civora_session"

func tokenHash(r *http.Request) []byte {
	c, err := r.Cookie(cookieName)
	if err != nil || len(c.Value) != 43 {
		return nil
	}
	h := sha256.Sum256([]byte(c.Value))
	return h[:]
}
func (a *App) lookupActor(r *http.Request) (User, bool, error) {
	h := tokenHash(r)
	if h == nil {
		return User{}, false, nil
	}
	ctx, cancel := context.WithTimeout(r.Context(), 4*time.Second)
	defer cancel()
	u, err := scanUser(a.Store.db.QueryRowContext(ctx, `SELECT `+userCols+` FROM civora_users u
 JOIN civora_sessions s ON u.id=s.user_id WHERE s.token_hash=$1 AND s.expires_at>now() AND u.enabled`, h))
	if errors.Is(err, sql.ErrNoRows) {
		return User{}, false, nil
	}
	return u, err == nil, err
}
func writeCookie(w http.ResponseWriter, r *http.Request, a *App, token string) {
	secure := strings.HasPrefix(a.requestOrigin(r), "https://")
	c := &http.Cookie{Name: cookieName, Value: token, HttpOnly: true, Secure: secure, SameSite: http.SameSiteLaxMode, Path: "/", MaxAge: int(sessionLife.Seconds())}
	if token == "" {
		c.MaxAge = -1
		c.Expires = time.Unix(1, 0)
	}
	http.SetCookie(w, c)
}
func revoke(tx *Tx, r *http.Request) error {
	if h := tokenHash(r); h != nil {
		_, err := tx.sql.ExecContext(tx.ctx, "DELETE FROM civora_sessions WHERE token_hash=$1", h)
		return err
	}
	return nil
}
func newSession(tx *Tx, r *http.Request, uid string) (string, error) {
	if err := revoke(tx, r); err != nil {
		return "", err
	}
	_, err := tx.sql.ExecContext(tx.ctx, `DELETE FROM civora_sessions WHERE expires_at<=now()
 OR token_hash IN (SELECT token_hash FROM civora_sessions WHERE user_id=$1 ORDER BY created_at DESC OFFSET 7)`, uid)
	if err != nil {
		return "", err
	}
	var raw [32]byte
	rand.Read(raw[:])
	token := base64.RawURLEncoding.EncodeToString(raw[:])
	digest := sha256.Sum256([]byte(token))
	_, err = tx.sql.ExecContext(tx.ctx, `INSERT INTO civora_sessions(token_hash,user_id,expires_at)
 VALUES($1,$2,now()+$3 * interval '1 second')`, digest[:], uid, sessionLife.Seconds())
	return token, err
}
func (a *App) session(w http.ResponseWriter, r *http.Request) {
	u, ok := a.Actor(r)
	if !ok {
		JSON(w, 200, map[string]any{"user": nil, "registrationOpen": a.registration})
		return
	}
	JSON(w, 200, map[string]any{"user": u, "registrationOpen": a.registration})
}
func (a *App) logout(w http.ResponseWriter, r *http.Request) {
	if err := a.Store.UpdateContext(r.Context(), func(tx *Tx) error { return revoke(tx, r) }); err != nil {
		Error(w, 503, "Sesi belum bisa diakhiri.")
		return
	}
	writeCookie(w, r, a, "")
	JSON(w, 200, map[string]bool{"ok": true})
}

// Only trust the address overwritten by a reverse proxy on an explicitly configured subnet.
func (a *App) clientIP(r *http.Request) string {
	remote, _, e := net.SplitHostPort(r.RemoteAddr)
	if e != nil {
		remote = r.RemoteAddr
	}
	if a.proxy != nil && a.proxy.Contains(net.ParseIP(remote)) {
		if ip := net.ParseIP(r.Header.Get("X-Real-IP")); ip != nil {
			return ip.String()
		}
	}
	return remote
}

func (a *App) allow(w http.ResponseWriter, r *http.Request, key string, limit, windowSec int) bool {
	digest := sha256.Sum256([]byte(key))
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	var n, retry int
	err := a.Store.db.QueryRowContext(ctx, `INSERT INTO civora_rate_limits AS rl(fingerprint,hits,expires_at)
 VALUES ($1,1,now()+$2 * interval '1 second')
 ON CONFLICT(fingerprint) DO UPDATE SET
 hits=CASE WHEN rl.expires_at<=now() THEN 1 ELSE rl.hits+1 END,
 expires_at=CASE WHEN rl.expires_at<=now() THEN excluded.expires_at ELSE rl.expires_at END
 RETURNING hits, GREATEST(1, CEIL(EXTRACT(EPOCH FROM expires_at - now()))::int)`, digest[:], windowSec).Scan(&n, &retry)
	if err != nil {
		Error(w, 503, "Sistem belum tersedia.")
		return false
	}
	if n == 1 {
		_, _ = a.Store.db.ExecContext(ctx, "DELETE FROM civora_rate_limits WHERE expires_at <= now()")
	}
	if n > limit {
		w.Header().Set("Retry-After", strconv.Itoa(retry))
		Error(w, 429, "Terlalu banyak percobaan. Silakan coba lagi nanti.")
		return false
	}
	return true
}
func (a *App) register(w http.ResponseWriter, r *http.Request) {
	if !a.registration {
		Error(w, 403, "Pendaftaran mandiri ditutup.")
		return
	}
	var in struct {
		Username    string `json:"username"`
		DisplayName string `json:"displayName"`
		District    string `json:"district"`
		Password    string `json:"password"`
	}
	if !Decode(w, r, &in) {
		return
	}
	if !a.allow(w, r, "register:"+a.clientIP(r), 12, 600) {
		return
	}
	u, err := prepareUser(User{Username: in.Username, DisplayName: in.DisplayName, District: in.District, Role: "warga"})
	if err != nil {
		Error(w, 400, errInvalid.Error())
		return
	}
	if !validPassword(in.Password) {
		Error(w, 400, errPassword.Error())
		return
	}
	encoded := hashPassword(in.Password)
	var token string
	err = a.Store.UpdateContext(r.Context(), func(tx *Tx) error {
		if err := tx.insertUser(u, encoded); err != nil {
			return err
		}
		token, err = newSession(tx, r, u.ID)
		return err
	})
	if errors.Is(err, errConflict) {
		Error(w, 409, err.Error())
		return
	}
	if err != nil {
		Error(w, 503, "Pendaftaran tidak tersimpan.")
		return
	}
	writeCookie(w, r, a, token)
	JSON(w, 201, map[string]any{"user": u, "registrationOpen": a.registration})
}

var errAuth = errors.New("nama pengguna atau kata sandi tidak cocok")

func (a *App) login(w http.ResponseWriter, r *http.Request) {
	var in struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}
	if !Decode(w, r, &in) {
		return
	}
	in.Username = cleanUsername(in.Username)
	ip := a.clientIP(r)
	if !a.allow(w, r, "login-ip:"+ip, 100, 60) {
		return
	}
	if !usernamePattern.MatchString(in.Username) || !validPassword(in.Password) {
		Error(w, 401, errAuth.Error())
		return
	}
	key := "login:" + ip + ":" + in.Username
	if !a.allow(w, r, key, 8, 60) {
		return
	}
	var encoded string
	err := a.Store.db.QueryRowContext(r.Context(), "SELECT password_hash FROM civora_users WHERE username=$1 AND enabled", in.Username).Scan(&encoded)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		Error(w, 503, "Sistem belum tersedia.")
		return
	}
	if !verifyPassword(encoded, in.Password) {
		Error(w, 401, errAuth.Error())
		return
	}
	var token string
	var u User
	err = a.Store.UpdateContext(r.Context(), func(tx *Tx) error {
		u, err = scanUser(tx.sql.QueryRowContext(tx.ctx, "SELECT "+userCols+" FROM civora_users WHERE username=$1 AND enabled AND password_hash=$2", in.Username, encoded))
		if errors.Is(err, sql.ErrNoRows) {
			return errAuth
		}
		if err != nil {
			return err
		}
		fingerprint := sha256.Sum256([]byte(key))
		if _, err = tx.sql.ExecContext(tx.ctx, "DELETE FROM civora_rate_limits WHERE fingerprint=$1", fingerprint[:]); err != nil {
			return err
		}
		token, err = newSession(tx, r, u.ID)
		return err
	})
	if errors.Is(err, errAuth) {
		Error(w, 401, errAuth.Error())
		return
	}
	if err != nil {
		Error(w, 503, "Sesi tidak tersimpan.")
		return
	}
	writeCookie(w, r, a, token)
	JSON(w, 200, map[string]any{"user": u, "registrationOpen": a.registration})
}

func (a *App) account(w http.ResponseWriter, r *http.Request) {
	u, ok := a.require(w, r)
	if !ok {
		return
	}
	var in struct {
		DisplayName     *string `json:"displayName"`
		District        *string `json:"district"`
		CurrentPassword string  `json:"currentPassword"`
		NewPassword     string  `json:"newPassword"`
	}
	if !Decode(w, r, &in) {
		return
	}
	if in.District != nil {
		if u.Role != "warga" {
			Error(w, 403, "Wilayah petugas ditetapkan pengelola.")
			return
		}
		*in.District = strings.TrimSpace(*in.District)
		if !goodText(*in.District, 0) {
			Error(w, 400, errInvalid.Error())
			return
		}
	}
	if in.DisplayName != nil {
		*in.DisplayName = strings.TrimSpace(*in.DisplayName)
		if !goodText(*in.DisplayName, 2) {
			Error(w, 400, errInvalid.Error())
			return
		}
	}
	var encoded, oldHash string
	if in.NewPassword != "" || in.CurrentPassword != "" {
		if !validPassword(in.NewPassword) || !validPassword(in.CurrentPassword) {
			Error(w, 400, errPassword.Error())
			return
		}
		if !a.allow(w, r, "password:"+u.ID, 6, 60) {
			return
		}
		if err := a.Store.db.QueryRowContext(r.Context(), "SELECT password_hash FROM civora_users WHERE id=$1 AND enabled", u.ID).Scan(&oldHash); err != nil {
			Error(w, 503, "Tidak dapat memeriksa akun.")
			return
		}
		if !verifyPassword(oldHash, in.CurrentPassword) {
			Error(w, 403, "Kata sandi saat ini tidak cocok.")
			return
		}
		encoded = hashPassword(in.NewPassword)
	}
	if in.DisplayName == nil && in.District == nil && encoded == "" {
		Error(w, 400, "Tidak ada perubahan akun.")
		return
	}
	var token string
	err := a.Store.UpdateContext(r.Context(), func(tx *Tx) error {
		var err error
		u, err = scanUser(tx.sql.QueryRowContext(tx.ctx, `UPDATE civora_users
 SET display_name=COALESCE($1,display_name),district=COALESCE($2,district),
 password_hash=COALESCE(NULLIF($3,''),password_hash),updated_at=now()
 WHERE id=$4 AND enabled AND ($5='' OR password_hash=$5)
 AND EXISTS(SELECT 1 FROM civora_sessions s WHERE s.token_hash=$6 AND s.user_id=$4 AND s.expires_at>now())
 RETURNING `+userCols, in.DisplayName, in.District, encoded, u.ID, oldHash, tokenHash(r)))
		if err != nil {
			return err
		}
		if encoded != "" {
			if _, err = tx.sql.ExecContext(tx.ctx, "DELETE FROM civora_sessions WHERE user_id=$1", u.ID); err != nil {
				return err
			}
			token, err = newSession(tx, r, u.ID)
		}
		return err
	})
	if errors.Is(err, sql.ErrNoRows) {
		Error(w, 401, "Sesi berubah, silakan masuk kembali.")
		return
	}
	if err != nil {
		Error(w, 503, "Perubahan akun belum tersimpan.")
		return
	}
	if token != "" {
		writeCookie(w, r, a, token)
	}
	JSON(w, 200, map[string]any{"user": u, "registrationOpen": a.registration})
}
