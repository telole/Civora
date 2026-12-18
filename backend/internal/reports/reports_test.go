package reports

import (
	"bytes"
	"civora/backend/internal/platform"
	"context"
	"encoding/json"
	"image"
	"image/png"
	"io"
	"mime/multipart"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"slices"
	"strconv"
	"strings"
	"testing"
	"time"
)

func fixture() input {
	return input{Title: "Judul pribadi pengujian", Description: "Uraian hanya untuk pemeriksa", District: "Kec. Tembalang", Kelurahan: "Tembalang", Address: "Patokan privat", Category: "jalan", Urgency: "normal"}
}
func TestDistrictAndSeparation(t *testing.T) {
	now := time.Now().UTC()
	u := platform.User{ID: "author", Role: "warga"}
	officer := platform.User{ID: "one", Role: "komunitas", District: "Tembalang"}
	other := platform.User{ID: "two", Role: "komunitas", District: "Kec. Tembalang"}
	users := []platform.User{officer, other}
	wrong := fixture()
	wrong.Kelurahan = "Sumurboto"
	if _, err := create(wrong, u, "", now); err == nil {
		t.Fatal("kelurahan outside selected district accepted")
	}
	obj, err := create(fixture(), u, "", now)
	if err != nil {
		t.Fatal(err)
	}
	if obj.queued(platform.User{Role: "komunitas", ID: "outsider", District: "Ngaliyan"}) {
		t.Fatal("wrong district in review queue")
	}
	v := input{Action: "verify", Version: 1, AgencyID: "komunitas", Reason: "Verifikasi internal"}
	if obj.apply(v, officer, []platform.User{officer}, nil, "", now) == nil {
		t.Fatal("selected unit with no independent closer")
	}
	if err = obj.apply(v, officer, users, nil, "", now); err != nil {
		t.Fatal(err)
	}
	if err = obj.apply(input{Action: "start", Version: 2}, other, users, nil, "", now); err != nil {
		t.Fatal(err)
	}
	v = input{Action: "close", Version: 3, Reason: "Pekerjaan dilaksanakan"}
	if obj.apply(v, officer, users, nil, "proof", now) == nil {
		t.Fatal("verifier also closed")
	}
	if obj.apply(v, other, users, nil, "", now) == nil {
		t.Fatal("missing evidence")
	}
	if err = obj.apply(v, other, users, nil, "proof", now); err != nil {
		t.Fatal(err)
	}
	if obj.Status != "tuntas" || obj.Closure.Actor != other.ID {
		t.Fatal("wrong closure")
	}
}

func TestValidatedImage(t *testing.T) {
	if _, err := normalizePhoto(strings.NewReader("bukan foto")); err == nil {
		t.Fatal("invalid image accepted")
	}
	if _, err := normalizePhoto(bytes.NewReader(make([]byte, maxPhoto+1))); err == nil {
		t.Fatal("oversized image accepted")
	}
	var b bytes.Buffer
	if err := png.Encode(&b, image.NewRGBA(image.Rect(0, 0, 4, 4))); err != nil {
		t.Fatal(err)
	}
	b.WriteString("PRIVATE_METADATA")
	normalized, err := normalizePhoto(&b)
	if err != nil || http.DetectContentType(normalized) != "image/jpeg" || bytes.Contains(normalized, []byte("PRIVATE_METADATA")) {
		t.Fatal("image was not re-encoded")
	}
}

// Run only against a disposable TEST_DATABASE_URL. The test provisions independent
// client cookie jars, never reuses an identity, and leaves test records in that
// database so concurrent package tests are never truncated or interfered with.
func TestPostgresReportJourneys(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("requires disposable PostgreSQL TEST_DATABASE_URL")
	}
	t.Setenv("CIVORA_ORIGIN", "")
	store, err := platform.OpenStore(context.Background(), dsn)
	if err != nil {
		t.Fatal(err)
	}
	defer store.Close()
	app := platform.NewApp(store)
	mux := http.NewServeMux()
	app.Register(mux)
	Register(mux, app)
	ts := httptest.NewServer(app.Protect(mux))
	defer ts.Close()
	call := func(c *http.Client, path string, body any, want int) []byte {
		t.Helper()
		var buf bytes.Buffer
		method, ct := "GET", "application/json"
		if body != nil {
			method = "POST"
			if fields, ok := body.(map[string]string); ok {
				w := multipart.NewWriter(&buf)
				for k, v := range fields {
					if k == "photo" {
						file, e := w.CreateFormFile(k, "field.png")
						if e != nil {
							t.Fatal(e)
						}
						if e = png.Encode(file, image.NewRGBA(image.Rect(0, 0, 16, 12))); e != nil {
							t.Fatal(e)
						}
					} else if err := w.WriteField(k, v); err != nil {
						t.Fatal(err)
					}
				}
				if err := w.Close(); err != nil {
					t.Fatal(err)
				}
				ct = w.FormDataContentType()
			} else if err := json.NewEncoder(&buf).Encode(body); err != nil {
				t.Fatal(err)
			}
		}
		req, err := http.NewRequest(method, ts.URL+path, &buf)
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Origin", ts.URL)
		req.Header.Set("Content-Type", ct)
		res, err := c.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		defer res.Body.Close()
		b, err := io.ReadAll(res.Body)
		if err != nil {
			t.Fatal(err)
		}
		if res.StatusCode != want {
			t.Fatalf("%s %s: want %d got %d %s", method, path, want, res.StatusCode, b)
		}
		return b
	}
	login := func(role, agency, district string) *http.Client {
		t.Helper()
		jar, _ := cookiejar.New(nil)
		c := &http.Client{Jar: jar, Timeout: 45 * time.Second}
		pass := platform.NewID("test-")
		u, err := app.CreateUser(platform.User{Username: platform.NewID("qa."), DisplayName: "Uji " + role, Role: role, AgencyID: agency, District: district}, pass)
		if err != nil {
			t.Fatal(err)
		}
		call(c, "/api/v1/auth/login", map[string]any{"username": u.Username, "password": pass}, 200)
		return c
	}
	visitor := &http.Client{Timeout: 45 * time.Second}
	owner, sub := login("warga", "", ""), login("warga", "", "")
	verifier, admin := login("komunitas", "", "Tembalang"), login("admin", "", "")
	a, b := login("petugas", "dpu", ""), login("petugas", "dishub", "")
	decode := func(payload []byte) view {
		t.Helper()
		var rv struct {
			Report view `json:"report"`
		}
		if err := json.Unmarshal(payload, &rv); err != nil {
			t.Fatal(err)
		}
		if rv.Report.ID == "" {
			t.Fatal("missing report")
		}
		return rv.Report
	}
	base := "/api/v1/reports"
	newReport := func() view {
		x := fixture()
		return decode(call(owner, base, map[string]string{"title": x.Title, "description": x.Description, "category": x.Category, "district": x.District, "kelurahan": x.Kelurahan, "address": x.Address, "photo": "upload"}, 201))
	}
	r := newReport()
	detail := func() string { return base + "/" + r.ID }
	act := func(c *http.Client, action, unit, target string, want int) {
		t.Helper()
		fields := map[string]string{"action": action, "version": strconv.Itoa(r.Version)}
		if !slices.Contains([]string{"follow", "unfollow", "start"}, action) {
			fields["reason"] = "catatan internal terproteksi"
		}
		if unit != "" {
			fields["agencyId"] = unit
		}
		if target != "" {
			fields["targetId"] = target
		}
		if action == "close" || action == "dispute" {
			fields["photo"] = "upload"
		}
		payload := call(c, detail()+"/actions", fields, want)
		if want == 200 {
			r = decode(payload)
		}
	}
	contains := func(c *http.Client, scope string) bool {
		return bytes.Contains(call(c, base+"?scope="+scope, nil, 200), []byte(r.ID))
	}
	assertPrivate := func() {
		t.Helper()
		raw := string(call(visitor, detail(), nil, 200))
		for _, secret := range []string{fixture().Title, fixture().Address, fixture().Description, "catatan internal", "disputePhoto", "beforePhoto", "usr-"} {
			if strings.Contains(raw, secret) {
				t.Fatalf("public response exposed %s", secret)
			}
		}
	}
	assertPublicGallery := func(expectedPhoto string) {
		t.Helper()
		raw := call(visitor, base+"?scope=all", nil, 200)
		var gallery struct {
			Items []view `json:"items"`
		}
		if err := json.Unmarshal(raw, &gallery); err != nil {
			t.Fatal(err)
		}
		for _, entry := range gallery.Items {
			if entry.ID != r.ID {
				continue
			}
			if entry.AfterPhoto != expectedPhoto {
				t.Fatalf("gallery evidence = %q, want %q", entry.AfterPhoto, expectedPhoto)
			}
			if entry.BeforePhoto != "" || entry.Address != "" || entry.Description != "" || len(entry.History) != 0 || len(entry.Timeline) != 0 {
				t.Fatal("gallery includes private intake or historical evidence")
			}
			return
		}
		t.Fatal("report missing from public gallery")
	}
	if !contains(verifier, "tasks") || !contains(owner, "mine") || contains(sub, "mine") {
		t.Fatal("initial queue or ownership")
	}
	assertPrivate()
	assertPublicGallery("")
	before := r.BeforePhoto
	if before == "" {
		t.Fatal("missing intake image")
	}
	call(owner, before, nil, 200)
	call(visitor, before, nil, 404)
	act(sub, "follow", "", "", 200)
	if !contains(sub, "followed") || contains(owner, "followed") {
		t.Fatal("follow lists")
	}
	act(verifier, "verify", "dpu", "", 200)
	if r.Status != "diverifikasi" || !contains(a, "tasks") || contains(b, "tasks") {
		t.Fatal("verification not scoped")
	}
	act(a, "transfer", "dishub", "", 200)
	if r.Status != "dialihkan" || r.AgencyID != "dpu" || !contains(b, "tasks") || contains(a, "tasks") {
		t.Fatal("pending owner or target")
	}
	act(a, "accept", "", "", 403)
	act(b, "return", "", "", 200)
	if r.Status != "diverifikasi" || r.AgencyID != "dpu" || !contains(a, "tasks") {
		t.Fatal("return did not restore")
	}
	act(a, "transfer", "dishub", "", 200)
	old := r.Version
	act(b, "accept", "", "", 200)
	if r.Status != "ditindaklanjuti" || r.AgencyID != "dishub" {
		t.Fatal("accept pending")
	}
	call(b, detail()+"/actions", input{Action: "accept", Version: old, Reason: "Keputusan lama"}, 409)
	var archived string
	for i := 0; i < 2; i++ {
		act(b, "close", "", "", 200)
		archived = r.AfterPhoto
		if r.Status != "tuntas" || archived == "" {
			t.Fatal("closure")
		}
		call(visitor, archived, nil, 200)
		assertPublicGallery(archived)
		act(owner, "dispute", "", "", 200)
		if r.Status != "diverifikasi" || r.AfterPhoto != "" || len(r.History) != i+1 || r.History[i].Photo != archived || r.History[i].ContestedPhoto == "" {
			t.Fatal("dispute archive")
		}
		assertPublicGallery("")
		proof := r.History[i].ContestedPhoto
		call(visitor, archived, nil, 200)
		call(visitor, proof, nil, 404)
		call(sub, proof, nil, 404)
		call(owner, proof, nil, 200)
		call(b, proof, nil, 200)
		assertPrivate()
		if i == 0 {
			act(b, "start", "", "", 200)
		}
	}
	if r.Escalation != "reopen_repeat" || !contains(admin, "tasks") || contains(b, "tasks") {
		t.Fatal("repeated disputes must pause closure")
	}
	act(admin, "resolve", "", "", 200)
	if !contains(b, "tasks") {
		t.Fatal("back to operator")
	}
	ownerFeed := string(call(owner, "/api/v1/notifications", nil, 200))
	subFeed := string(call(sub, "/api/v1/notifications", nil, 200))
	if !strings.Contains(ownerFeed, "peninjauan eskalasi") || !strings.Contains(subFeed, r.ID) || strings.Contains(subFeed, "catatan internal") {
		t.Fatal("notification audience")
	}
	act(sub, "unfollow", "", "", 200)
	if contains(sub, "followed") {
		t.Fatal("still following")
	}
	original := r.ID
	r = newReport()
	act(admin, "reject", "", "", 200)
	act(sub, "appeal", "", "", 403)
	act(owner, "appeal", "", "", 200)
	if !contains(admin, "tasks") {
		t.Fatal("appeal queue")
	}
	act(admin, "accept_appeal", "", "", 200)
	if r.Status != "diterima" || !contains(verifier, "tasks") {
		t.Fatal("accepted appeal not returned to review")
	}
	act(verifier, "merge", "", original, 200)
	if r.Status != "digabung" || r.MergedInto != original {
		t.Fatal("merge")
	}
	act(admin, "unmerge", "", "", 200)
	if r.Status != "diterima" || r.MergedInto != "" {
		t.Fatal("unmerge")
	}
	act(admin, "reject", "", "", 200)
	act(owner, "appeal", "", "", 403)
	assertPrivate()
}
