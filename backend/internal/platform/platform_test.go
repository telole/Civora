package platform

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"
)

func TestOriginAndDeliveryContract(t *testing.T) {
	for _, o := range []string{"https://portal.example.org", "http://localhost:8080", "http://127.0.0.1", "http://[::1]:8000", ""} {
		if err := ValidateOrigin(o); err != nil {
			t.Errorf("valid origin %q: %v", o, err)
		}
	}
	for _, o := range []string{"http://portal.example.org", "https://example.org/app", "https://name@example.org", "file:///tmp", "https://host?foo=1"} {
		if ValidateOrigin(o) == nil {
			t.Errorf("invalid origin accepted: %q", o)
		}
	}
	t.Setenv("CIVORA_ORIGIN", "https://portal.example.org")
	a := NewApp(nil)
	h := a.Protect(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) { writeCookie(w, r, a, "opaque"); JSON(w, 200, nil) }))
	for _, tt := range []struct {
		origin, typ, host string
		want              int
	}{
		{"https://portal.example.org", "application/json", "portal.example.org", 200},
		{"https://portal.example.org", "multipart/form-data; boundary=image", "portal.example.org", 200},
		{"", "application/json", "portal.example.org", 403},
		{"https://other.example.org", "application/json", "portal.example.org", 403},
		{"https://portal.example.org", "application/json", "other.example.org", 403},
		{"https://portal.example.org", "text/plain", "portal.example.org", 415},
	} {
		r := httptest.NewRequest("POST", "https://"+tt.host+"/api/v1/auth/login", nil)
		r.Header.Set("Origin", tt.origin)
		r.Header.Set("Content-Type", tt.typ)
		rec := httptest.NewRecorder()
		h.ServeHTTP(rec, r)
		if rec.Code != tt.want {
			t.Errorf("%+v: %d", tt, rec.Code)
		}
		if rec.Code == 200 {
			c := rec.Result().Cookies()[0]
			if !c.Secure || !c.HttpOnly || c.SameSite != http.SameSiteLaxMode || c.Domain != "" {
				t.Fatal("incomplete secure cookie flags")
			}
		}
	}
}

func TestAccountScopeAndValidation(t *testing.T) {
	valid := User{Role: "warga", Username: "Warga.Example", DisplayName: "Warga Uji"}
	u, err := prepareUser(valid)
	if err != nil || u.Username != "warga.example" || u.ID == "" {
		t.Fatal("invalid normalization")
	}
	for _, bad := range []User{
		{Role: "guest", Username: "demo-user", DisplayName: "Test"},
		{Role: "petugas", Username: "demo-user", DisplayName: "Test"},
		{Role: "petugas", Username: "demo-user", DisplayName: "Test", AgencyID: "unknown"},
		{Role: "admin", Username: "demo-user", DisplayName: "Test", AgencyID: "dishub"},
	} {
		if _, err := prepareUser(bad); err == nil {
			t.Fatal("out-of-scope identity accepted")
		}
	}
	if validPassword("short") || validPassword(strings.Repeat(" ", 15)) {
		t.Fatal("invalid password accepted")
	}
}

func testDB(t *testing.T) *Store {
	t.Helper()
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires an isolated TEST_DATABASE_URL")
	}
	db, err := OpenStore(context.Background(), dsn)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(func() { db.Close() })
	return db
}
func TestPostgresCommitRollbackAndConcurrentWriters(t *testing.T) {
	db := testDB(t)
	second := testDB(t)
	bucket := NewID("case-")
	stop := errors.New("cancel flow")
	err := db.Update(func(tx *Tx) error {
		if e := tx.Put(bucket, "abort", 123); e != nil {
			return e
		}
		return stop
	})
	if !errors.Is(err, stop) {
		t.Fatal(err)
	}
	const count = 12
	results := make(chan error, count)
	for i := 0; i < count; i++ {
		s := []*Store{db, second}[i%2]
		go func() {
			results <- s.Update(func(tx *Tx) error {
				var n int
				if _, err := tx.Get(bucket, "count", &n); err != nil {
					return err
				}
				return tx.Put(bucket, "count", n+1)
			})
		}()
	}
	for i := 0; i < count; i++ {
		if err := <-results; err != nil {
			t.Fatal(err)
		}
	}
	if err := db.View(func(tx *Tx) error {
		var records []int
		if err := tx.List(bucket, &records); err != nil {
			return err
		}
		if len(records) != 1 || records[0] != count {
			return fmt.Errorf("incorrect committed records: %v", records)
		}
		if !errors.Is(tx.Delete(bucket, "count"), errReadOnly) {
			return errors.New("write allowed in read-only transaction")
		}
		return nil
	}); err != nil {
		t.Fatal(err)
	}
}

func TestPostgresSessionLifecycleAndNotifications(t *testing.T) {
	db := testDB(t)
	t.Setenv("CIVORA_ORIGIN", "")
	t.Setenv("CIVORA_REGISTRATION", "open")
	a := NewApp(db)
	mux := http.NewServeMux()
	a.Register(mux)
	server := httptest.NewServer(a.Protect(mux))
	defer server.Close()
	browser := func() *http.Client {
		j, _ := cookiejar.New(nil)
		return &http.Client{Jar: j, Timeout: 20 * time.Second}
	}
	first, other := browser(), browser()
	call := func(c *http.Client, method, path string, body any, want int) map[string]any {
		t.Helper()
		data, _ := json.Marshal(body)
		r, err := http.NewRequest(method, server.URL+"/api/v1"+path, bytes.NewReader(data))
		if err != nil {
			t.Fatal(err)
		}
		r.Header.Set("Origin", server.URL)
		r.Header.Set("Content-Type", "application/json")
		res, err := c.Do(r)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, _ := io.ReadAll(res.Body)
		if res.StatusCode != want {
			t.Fatalf("%s %s: status %d, expected %d: %s", method, path, res.StatusCode, want, b)
		}
		if strings.Contains(string(b), "password_hash") || strings.Contains(string(b), "$argon2") {
			t.Fatal("hash leaked in API response")
		}
		var out map[string]any
		if err := json.Unmarshal(b, &out); err != nil {
			t.Fatal(err)
		}
		return out
	}
	if call(first, "GET", "/session", nil, 200)["user"] != nil {
		t.Fatal("unexpected user")
	}
	username := NewID("test-")
	pwd := NewID("password-")
	info := map[string]string{"username": username, "password": pwd, "displayName": "Warga Simulasi", "role": "admin"}
	call(first, "POST", "/auth/register", info, 400)
	delete(info, "role")
	profile := call(first, "POST", "/auth/register", info, 201)["user"].(map[string]any)
	if profile["role"] != "warga" {
		t.Fatal("unexpected registered role")
	}
	uid := profile["id"].(string)
	var encoded string
	if err := db.db.QueryRow("SELECT password_hash FROM civora_users WHERE id=$1", uid).Scan(&encoded); err != nil || !strings.HasPrefix(encoded, hashPrefix) {
		t.Fatal("password hash not persisted")
	}
	call(other, "POST", "/auth/register", info, 409)
	identity := map[string]string{"username": username, "password": pwd}
	call(other, "POST", "/auth/login", identity, 200)
	call(first, "PATCH", "/account", map[string]string{"displayName": "Nama Diperbarui", "district": "Tembalang"}, 200)
	if call(other, "GET", "/session", nil, 200)["user"].(map[string]any)["displayName"] != "Nama Diperbarui" {
		t.Fatal("profile update absent in second session")
	}
	updated := NewID("reset-")
	call(first, "PATCH", "/account", map[string]string{"currentPassword": pwd, "newPassword": updated}, 200)
	if call(other, "GET", "/session", nil, 200)["user"] != nil {
		t.Fatal("password rotation did not revoke second session")
	}
	info["username"] = NewID("other-")
	call(other, "POST", "/auth/register", info, 201)
	if err := db.Update(func(tx *Tx) error { return Notify(tx, uid, "Title", "Message", "#laporan") }); err != nil {
		t.Fatal(err)
	}
	notifications := call(first, "GET", "/notifications", nil, 200)["items"].([]any)
	if len(notifications) != 1 || len(call(other, "GET", "/notifications", nil, 200)["items"].([]any)) != 0 {
		t.Fatal("wrong recipient")
	}
	id := notifications[0].(map[string]any)["id"].(string)
	call(other, "POST", "/notifications/"+id+"/read", map[string]string{}, 404)
	call(first, "POST", "/notifications/"+id+"/read", map[string]string{}, 200)
	if !call(first, "GET", "/notifications", nil, 200)["items"].([]any)[0].(map[string]any)["read"].(bool) {
		t.Fatal("missing read state")
	}
	call(first, "POST", "/auth/logout", map[string]string{}, 200)
	call(first, "GET", "/notifications", nil, 401)
	identity["password"] = updated
	call(first, "POST", "/auth/login", identity, 200)
	if err := a.SetEnabled(username, false); err != nil {
		t.Fatal(err)
	}
	if call(first, "GET", "/session", nil, 200)["user"] != nil {
		t.Fatal("disabled user still authenticated")
	}
	if err := a.SetEnabled(username, true); err != nil {
		t.Fatal(err)
	}
	if err := a.ResetPassword(username, pwd); err != nil {
		t.Fatal(err)
	}
	identity["password"] = pwd
	call(first, "POST", "/auth/login", identity, 200)
}

func TestPostgresClosedRegistrationAndRateWindows(t *testing.T) {
	db := testDB(t)
	t.Setenv("CIVORA_REGISTRATION", "closed")
	t.Setenv("CIVORA_ORIGIN", "")
	a := NewApp(db)
	mux := http.NewServeMux()
	a.Register(mux)
	server := httptest.NewServer(a.Protect(mux))
	defer server.Close()
	res, err := http.Get(server.URL + "/api/v1/session")
	if err != nil {
		t.Fatal(err)
	}
	var cfg struct {
		RegistrationOpen *bool `json:"registrationOpen"`
	}
	err = json.NewDecoder(res.Body).Decode(&cfg)
	res.Body.Close()
	if err != nil || cfg.RegistrationOpen == nil || *cfg.RegistrationOpen {
		t.Fatal("registration should be closed")
	}
	req, _ := http.NewRequest("POST", server.URL+"/api/v1/auth/register", strings.NewReader("{}"))
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Origin", server.URL)
	res, err = http.DefaultClient.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	res.Body.Close()
	if res.StatusCode != 403 {
		t.Fatal("registration should be rejected")
	}
	key := NewID("test-window-")
	for i := 0; i < 3; i++ {
		recorder := httptest.NewRecorder()
		if a.allow(recorder, req, key, 2, 60) != (i < 2) {
			t.Fatalf("wrong rate window: %d", i)
		}
		if i == 2 && (recorder.Code != 429 || recorder.Header().Get("Retry-After") == "") {
			t.Fatal("retry advice missing")
		}
	}
}
