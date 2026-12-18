package platform

import (
	"context"
	"encoding/json"
	"errors"
	"io"
	"mime"
	"net"
	"net/http"
	"net/url"
	"os"
	"strings"
)

func JSON(w http.ResponseWriter, status int, data any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.Header().Set("Cache-Control", "no-store")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}
func Error(w http.ResponseWriter, status int, message string) {
	JSON(w, status, map[string]string{"error": message})
}

const jsonLimit = 256 << 10

func Decode(w http.ResponseWriter, r *http.Request, out any) bool {
	typ, _, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || typ != "application/json" {
		Error(w, 415, "Gunakan application/json.")
		return false
	}
	r.Body = http.MaxBytesReader(w, r.Body, jsonLimit)
	d := json.NewDecoder(r.Body)
	d.DisallowUnknownFields()
	err = d.Decode(out)
	if err == nil {
		err = d.Decode(new(any))
		if errors.Is(err, io.EOF) {
			return true
		}
	}
	var tooLarge *http.MaxBytesError
	if errors.As(err, &tooLarge) {
		Error(w, 413, "Data terlalu besar.")
	} else {
		Error(w, 400, "Periksa kolom dan format JSON.")
	}
	return false
}

type App struct {
	Store         *Store
	origin        string
	invalidOrigin bool
	registration  bool
	proxy         *net.IPNet
}

func NewApp(store *Store) *App {
	raw := strings.TrimSpace(os.Getenv("CIVORA_ORIGIN"))
	reg := strings.TrimSpace(os.Getenv("CIVORA_REGISTRATION"))
	_, proxy, _ := net.ParseCIDR(strings.TrimSpace(os.Getenv("CIVORA_TRUSTED_PROXY_CIDR")))
	return &App{Store: store, origin: strings.TrimSuffix(raw, "/"), invalidOrigin: ValidateOrigin(raw) != nil, registration: reg == "" || reg == "open", proxy: proxy}
}
func localHost(host string) bool {
	if strings.EqualFold(host, "localhost") {
		return true
	}
	ip := net.ParseIP(host)
	return ip != nil && ip.IsLoopback()
}
func ValidateOrigin(raw string) error {
	raw = strings.TrimSpace(raw)
	if raw == "" {
		return nil
	}
	u, err := url.Parse(raw)
	if err != nil || u.Hostname() == "" || u.User != nil || u.RawQuery != "" || u.Fragment != "" || u.ForceQuery || u.RawFragment != "" || (u.Path != "" && u.Path != "/") ||
		(u.Scheme != "https" && !(u.Scheme == "http" && localHost(u.Hostname()))) {
		return errors.New("invalid CIVORA_ORIGIN; expected https://host[:port], or HTTP for loopback only")
	}
	return nil
}
func (a *App) requestOrigin(r *http.Request) string {
	if a.invalidOrigin {
		return ""
	}
	if a.origin != "" {
		u, err := url.Parse(a.origin)
		if err != nil || !strings.EqualFold(r.Host, u.Host) {
			return ""
		}
		return a.origin
	}
	host, _, err := net.SplitHostPort(r.Host)
	if err != nil {
		host = strings.Trim(r.Host, "[]")
	}
	if !localHost(host) {
		return ""
	}
	if r.TLS != nil {
		return "https://" + r.Host
	}
	return "http://" + r.Host
}

type principalKey struct{}
type principal struct {
	user User
	ok   bool
}

func (a *App) Protect(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		origin := a.requestOrigin(r)
		if origin == "" {
			Error(w, 403, "Alamat aplikasi tidak sesuai.")
			return
		}
		switch r.Method {
		case "GET", "HEAD":
		case "POST", "PATCH", "PUT", "DELETE":
			if len(r.Header.Values("Origin")) != 1 || r.Header.Get("Origin") != origin || strings.EqualFold(r.Header.Get("Sec-Fetch-Site"), "cross-site") {
				Error(w, 403, "Asal permintaan tidak sesuai.")
				return
			}
			typ, _, _ := mime.ParseMediaType(r.Header.Get("Content-Type"))
			if typ != "application/json" && typ != "multipart/form-data" {
				Error(w, 415, "Format permintaan tidak didukung.")
				return
			}
			ceiling := int64(jsonLimit)
			if typ == "multipart/form-data" {
				ceiling = (5 << 20) + (192 << 10)
			}
			if r.ContentLength > ceiling {
				Error(w, 413, "Data terlalu besar.")
				return
			}
			r.Body = http.MaxBytesReader(w, r.Body, ceiling)
		default:
			Error(w, 405, "Metode tidak tersedia.")
			return
		}
		u, ok, err := a.lookupActor(r)
		if err != nil {
			Error(w, 503, "Layanan sesi belum tersedia.")
			return
		}
		next.ServeHTTP(w, r.WithContext(context.WithValue(r.Context(), principalKey{}, principal{u, ok})))
	})
}
func (a *App) Actor(r *http.Request) (User, bool) {
	if p, ok := r.Context().Value(principalKey{}).(principal); ok {
		return p.user, p.ok
	}
	u, ok, _ := a.lookupActor(r)
	return u, ok
}
func (a *App) require(w http.ResponseWriter, r *http.Request) (User, bool) {
	u, ok := a.Actor(r)
	if !ok {
		Error(w, 401, "Silakan masuk terlebih dahulu.")
	}
	return u, ok
}
func (a *App) Register(m *http.ServeMux) {
	m.HandleFunc("GET /api/v1/session", a.session)
	m.HandleFunc("POST /api/v1/auth/login", a.login)
	m.HandleFunc("POST /api/v1/auth/logout", a.logout)
	m.HandleFunc("POST /api/v1/auth/register", a.register)
	m.HandleFunc("PATCH /api/v1/account", a.account)
	m.HandleFunc("GET /api/v1/notifications", a.notifications)
	m.HandleFunc("POST /api/v1/notifications/{id}/read", a.markRead)
}
