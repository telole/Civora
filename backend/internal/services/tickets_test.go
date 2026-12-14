package services

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"net/url"
	"os"
	"sort"
	"strings"
	"testing"

	"civora/backend/internal/platform"
)

func TestDirectory(t *testing.T) {
	mux := http.NewServeMux()
	Register(mux, nil)
	w := httptest.NewRecorder()
	mux.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/services", nil))
	var body struct {
		Items []Service `json:"items"`
	}
	if err := json.Unmarshal(w.Body.Bytes(), &body); err != nil || w.Code != 200 || len(body.Items) != 6 {
		t.Fatal("directory response", w.Code, err)
	}
	want := map[string]string{"sidnok-adminduk": "disdukcapil", "epuskesmas-pustaka": "dinkes", "bapenda-lakone-pbb": "bapenda", "dpmptsp-perizinan": "dpmptsp"}
	seen := map[string]bool{}
	for _, s := range body.Items {
		if seen[s.Slug] {
			t.Fatal("duplicate slug", s.Slug)
		}
		seen[s.Slug] = true
		if s.Requestable != (want[s.Slug] != "") || s.Requestable && want[s.Slug] != s.AgencyID {
			t.Fatal("bad agency mapping", s)
		}
		for _, link := range []string{s.OfficialURL, s.GuideURL} {
			if link == "" && link != s.OfficialURL {
				continue
			}
			u, err := url.Parse(link)
			if err != nil || u.Scheme != "https" || !strings.HasSuffix(u.Hostname(), ".semarangkota.go.id") {
				t.Fatal("unexpected external URL", link)
			}
		}
		w = httptest.NewRecorder()
		mux.ServeHTTP(w, httptest.NewRequest("GET", "/api/v1/services/"+s.Slug, nil))
		if w.Code != 200 {
			t.Fatal("no guide", s.Slug)
		}
	}
	for slug := range want {
		if !seen[slug] {
			t.Fatal("service missing", slug)
		}
	}
}

func TestTicketTransitions(t *testing.T) {
	u := platform.User{ID: "staff", Role: "petugas", AgencyID: "dinkes"}
	a := platform.User{ID: "owner", Role: "komunitas"}
	if operator(platform.User{ID: "staff", Role: "petugas", AgencyID: "dpu"}, "dpu") {
		t.Fatal("report-only staff granted service access")
	}
	ticket := record{ApplicantID: a.ID, detail: detail{summary: summary{Status: accepted, AgencyID: "dinkes"}}}
	if !authorized(u, ticket) || !authorized(a, ticket) {
		t.Fatal("assigned unit or applicant inaccessible")
	}
	for _, other := range []platform.User{{Role: "admin", ID: "adm"}, {Role: "warga", ID: "other"}, {ID: "agent", Role: "petugas", AgencyID: "bapenda"}, {}} {
		if authorized(other, ticket) || change(&ticket, other, decision{Status: processing}) == nil {
			t.Error("incorrect scope", other.Role)
		}
	}
	if change(&ticket, u, decision{Status: completed}) == nil || ticket.Status != accepted {
		t.Fatal("invalid skip")
	}
	if change(&ticket, u, decision{Status: processing}) != nil || change(&ticket, u, decision{Status: processing}) == nil {
		t.Fatal("invalid repeat")
	}
	if change(&ticket, u, decision{Status: completed, Note: "Panduan sudah tersedia."}) != nil || ticket.Status != completed || len(ticket.History) != 2 {
		t.Fatal("invalid history")
	}
	for _, raw := range []string{"", "short", strings.Repeat("A", 501), "Nomor pribadi 1234567890123456", "naskah\x00rusak"} {
		if _, err := cleanNote(raw, false); err == nil {
			t.Error("invalid note accepted")
		}
	}
}

// Opt-in: use a disposable TEST_DATABASE_URL, never a production DSN.
// Distinct cookie jars exercise account separation through the real HTTP API.
func TestPostgresServices(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL for isolated PostgreSQL")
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
	server := httptest.NewServer(app.Protect(mux))
	defer server.Close()

	type reply struct {
		Ticket detail `json:"ticket"`
		Count  int    `json:"activeCount"`
		Items  []struct {
			ID   string `json:"id"`
			Link string `json:"link"`
		} `json:"items"`
	}
	request := func(c *http.Client, path string, body any, want int) reply {
		t.Helper()
		method := "GET"
		var b bytes.Buffer
		if body != nil {
			method = "POST"
			if err := json.NewEncoder(&b).Encode(body); err != nil {
				t.Fatal(err)
			}
		}
		req, err := http.NewRequest(method, server.URL+"/api/v1/"+path, &b)
		if err != nil {
			t.Fatal(err)
		}
		req.Header.Set("Content-Type", "application/json")
		req.Header.Set("Origin", server.URL)
		res, err := c.Do(req)
		if err != nil {
			t.Fatal(err)
		}
		raw, err := io.ReadAll(res.Body)
		res.Body.Close()
		if err != nil || res.StatusCode != want {
			t.Fatalf("%s %s: expected %d got %d with %s (%v)", method, path, want, res.StatusCode, raw, err)
		}
		if bytes.Contains(raw, []byte(`"applicantId"`)) || bytes.Contains(raw, []byte(`"actorId"`)) {
			t.Fatalf("internal actor field leaked by %s", path)
		}
		var out reply
		if len(raw) > 0 {
			if err := json.Unmarshal(raw, &out); err != nil {
				t.Fatal(err)
			}
		}
		return out
	}
	login := func(role, agency string) *http.Client {
		t.Helper()
		plain := platform.NewID("Test-")
		u, err := app.CreateUser(platform.User{Username: platform.NewID("svc-"), DisplayName: "Akun Uji", Role: role, AgencyID: agency, District: "Tembalang"}, plain)
		if err != nil {
			t.Fatal(err)
		}
		jar, _ := cookiejar.New(nil)
		c := &http.Client{Jar: jar}
		request(c, "auth/login", map[string]string{"username": u.Username, "password": plain}, 200)
		return c
	}
	const path = "service-tickets"
	request(server.Client(), path, nil, 401)
	citizen, group := login("warga", ""), login("komunitas", "")
	request(citizen, path, submission{ServiceSlug: "dlh-sampah-lingkungan", Note: "Pertanyaan uji internal."}, 422)
	operators := map[string]*http.Client{}
	for _, svc := range catalog {
		if svc.Requestable {
			operators[svc.AgencyID] = login("petugas", svc.AgencyID)
		}
	}
	request(citizen, path, map[string]string{"applicantId": "not-accepted", "agencyId": "not-accepted"}, 400)
	for i, svc := range catalog {
		if !svc.Requestable {
			continue
		}
		owner, other := citizen, group
		if i%2 == 1 {
			owner, other = other, owner
		}
		op := operators[svc.AgencyID]
		wrong := operators["dinkes"]
		if wrong == op {
			wrong = operators["disdukcapil"]
		}
		start := request(op, path, nil, 200).Count
		body := submission{ServiceSlug: svc.Slug, Note: "Bagaimana cara membuka panduan layanan ini?", RequestID: platform.NewID("request-")}
		ticket := request(owner, path, body, 201).Ticket
		if !strings.HasPrefix(ticket.ID, "LYN-") || ticket.AgencyID != svc.AgencyID || ticket.Status != accepted || len(ticket.History) != 1 {
			t.Fatal("initial ticket", ticket)
		}
		if request(owner, path, body, 200).Ticket.ID != ticket.ID {
			t.Fatal("replay created a second ticket")
		}
		body.Note = "Pertanyaan lain dengan kunci sama."
		request(owner, path, body, 409)
		href := path + "/" + ticket.ID
		request(other, href, nil, 404)
		request(wrong, href, nil, 404)
		if request(op, path, nil, 200).Count != start+1 {
			t.Fatal("queue count not synchronized")
		}
		request(owner, href+"/status", decision{Status: processing}, 403)
		request(wrong, href+"/status", decision{Status: processing}, 404)
		request(op, href+"/status", decision{Status: completed}, 409)
		// Simultaneous actions by the same operator must not double-notify.
		codes := make(chan int, 2)
		for j := 0; j < 2; j++ {
			go func() {
				req, _ := http.NewRequest("POST", server.URL+"/api/v1/"+href+"/status", strings.NewReader(`{"status":"Diproses"}`))
				req.Header.Set("Content-Type", "application/json")
				req.Header.Set("Origin", server.URL)
				resp, err := op.Do(req)
				if err != nil {
					codes <- 0
					return
				}
				resp.Body.Close()
				codes <- resp.StatusCode
			}()
		}
		status := []int{<-codes, <-codes}
		sort.Ints(status)
		if status[0] != 200 || status[1] != 409 {
			t.Fatal("concurrent process", status)
		}
		if request(op, path, nil, 200).Count != start+1 {
			t.Fatal("active ticket disappeared")
		}
		request(op, href+"/status", decision{Status: completed, Note: "Silakan gunakan panduan di tautan resmi."}, 200)
		if request(op, path, nil, 200).Count != start {
			t.Fatal("closed ticket still active")
		}
		final := request(owner, href, nil, 200).Ticket
		if final.Status != completed || len(final.History) != 3 || final.History[2].Note == "" {
			t.Fatal("bad final history", final.History)
		}
		for client, n := range map[*http.Client]int{owner: 3, op: 1, other: 0, wrong: 0} {
			count := 0
			for _, item := range request(client, "notifications", nil, 200).Items {
				if item.Link == link(ticket.ID) {
					count++
				}
			}
			if count != n {
				t.Fatalf("notification count %s got %d want %d", svc.AgencyID, count, n)
			}
		}
		t.Logf("%s: own scoped queue 0 delta after closure, single notification per transition", svc.AgencyID)
	}
}
