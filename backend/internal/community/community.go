// Package community implements the public forum, program registration and the
// private moderation inbox. Resources returned by HTTP handlers are projections;
// storage records can include reporter IDs and must never be sent directly.
package community

import (
	"errors"
	"net/http"
	"strings"
	"time"
	"unicode"
	"unicode/utf8"

	"civora/backend/internal/platform"
)

const (
	prefix   = "/api/v1/community"
	programs = "community_programs"
	programArchives = "community_program_archive"
	topics   = "community_topics"
	cases    = "community_moderation"
	history  = "community_activity"
)

type server struct{ app *platform.App }

func Register(mux *http.ServeMux, app *platform.App) {
	s := server{app}
	mux.HandleFunc("GET "+prefix+"/programs", s.programList)
	mux.HandleFunc("GET "+prefix+"/programs/archive", s.programArchiveList)
	mux.HandleFunc("POST "+prefix+"/programs", s.programCreate)
	mux.HandleFunc("POST "+prefix+"/programs/{id}/{action}", s.programAction)
	mux.HandleFunc("GET "+prefix+"/topics", s.topicList)
	mux.HandleFunc("POST "+prefix+"/topics", s.topicCreate)
	mux.HandleFunc("GET "+prefix+"/topics/{id}", s.topicDetail)
	mux.HandleFunc("POST "+prefix+"/topics/{id}/comments", s.commentCreate)
	mux.HandleFunc("POST "+prefix+"/topics/{id}/support", s.support)
	mux.HandleFunc("POST "+prefix+"/topics/{id}/flag", s.flagContent)
	mux.HandleFunc("GET "+prefix+"/moderation", s.moderationList)
	mux.HandleFunc("POST "+prefix+"/moderation/{id}", s.moderationDecision)
}

type clientError struct {
	code int
	text string
}

func (e clientError) Error() string { return e.text }

func conflict(msg string) error { return clientError{http.StatusConflict, msg} }
func invalid(msg string) error  { return clientError{http.StatusUnprocessableEntity, msg} }
func missing() error {
	return clientError{http.StatusNotFound, "Konten tidak ditemukan atau sudah tidak tersedia."}
}

func send(w http.ResponseWriter, status int, response any, err error) {
	w.Header().Set("Cache-Control", "private, no-store")
	if err == nil {
		platform.JSON(w, status, response)
		return
	}
	var problem clientError
	if errors.As(err, &problem) {
		platform.Error(w, problem.code, problem.text)
		return
	}
	platform.Error(w, http.StatusInternalServerError, "Perubahan belum dapat disimpan atau dibaca. Coba lagi.")
}

func (s server) signedIn(w http.ResponseWriter, r *http.Request, adminOnly bool) (platform.User, bool) {
	u, ok := s.app.Actor(r)
	if !ok || u.ID == "" {
		platform.Error(w, http.StatusUnauthorized, "Masuk untuk melanjutkan.")
		return platform.User{}, false
	}
	if adminOnly && u.Role != "admin" {
		platform.Error(w, http.StatusForbidden, "Hanya Admin yang dapat melakukan tindakan ini.")
		return platform.User{}, false
	}
	return u, true
}

func now() string { return time.Now().UTC().Format(time.RFC3339Nano) }

func validText(v string, min, max int) bool {
	n := utf8.RuneCountInString(v)
	if n < min || n > max || !utf8.ValidString(v) {
		return false
	}
	for _, ch := range v {
		if unicode.IsControl(ch) && ch != '\n' && ch != '\r' && ch != '\t' {
			return false
		}
	}
	return true
}

func line(v string) string { return strings.Join(strings.Fields(v), " ") }

var districts = []string{
	"Banyumanik", "Candisari", "Gajahmungkur", "Gayamsari", "Genuk", "Gunungpati",
	"Mijen", "Ngaliyan", "Pedurungan", "Semarang Barat", "Semarang Selatan",
	"Semarang Tengah", "Semarang Timur", "Semarang Utara", "Tembalang", "Tugu",
}

func district(in string) string {
	name := strings.TrimSpace(strings.TrimPrefix(line(in), "Kec."))
	for _, d := range districts {
		if strings.EqualFold(d, name) {
			return d
		}
	}
	return ""
}

// A feed author is a public role label, never a username, display name or identity.
func roleLabel(u platform.User) string {
	switch u.Role {
	case "admin":
		return "Admin"
	case "petugas":
		return "Petugas"
	case "komunitas":
		return "Komunitas"
	default:
		return "Warga"
	}
}

func record(tx *platform.Tx, actorID, action, target string) error {
	return tx.Put(history, platform.NewID("EVT-"), map[string]string{
		"at": now(), "actorId": actorID, "action": action, "target": target,
	})
}
