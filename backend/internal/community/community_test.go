package community

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"net/http"
	"net/http/cookiejar"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"civora/backend/internal/platform"
)

func TestQuotaAndClosedMembership(t *testing.T) {
	p := program{programInput: programInput{Kind: "campaign", Quota: 1}}
	if changed, err := p.apply("one", "join"); !changed || err != nil {
		t.Fatal("first registration", err)
	}
	if changed, err := p.apply("one", "join"); changed || err != nil {
		t.Fatal("retried registration must be idempotent")
	}
	if changed, err := p.apply("two", "join"); changed || err == nil {
		t.Fatal("full campaign accepted another participant")
	}
	if !p.view("one").Joined || p.view("two").Joined || p.view("").Joined {
		t.Fatal("membership not scoped by actor")
	}
	if _, err := p.apply("staff", "close"); err != nil {
		t.Fatal(err)
	}
	if changed, err := p.apply("one", "leave"); !changed || err != nil {
		t.Fatal("member cannot leave a closed campaign")
	}
	if changed, err := p.apply("two", "join"); changed || err == nil {
		t.Fatal("closed campaign accepted membership")
	}
	if len(p.Members) != 0 {
		t.Fatal("incorrect counter")
	}
}

func TestModerationProjection(t *testing.T) {
	topic := topic{post: post{ID: "item", ActorID: "personal-id", Supporters: map[string]bool{"private-voter": true}},
		Comments: []comment{
			{post: post{ID: "hidden-parent", Hidden: true}, Text: "hidden-content"},
			{post: post{ID: "child", ActorID: "personal-id"}, ParentID: "hidden-parent", Text: "child remains"},
		}}
	if topic.summary("").CommentCount != 1 {
		t.Fatal("incorrect visible comment count")
	}
	comments := topic.visibleComments("")
	if len(comments) != 1 || comments[0].ParentID != "" || comments[0].Text != "child remains" {
		t.Fatal("reply lost or hidden parent referenced")
	}
	raw, err := json.Marshal([]any{topic.summary(""), comments})
	if err != nil {
		t.Fatal(err)
	}
	for _, word := range []string{"actorId", "personal-id", "private-voter", "hidden-parent", "hidden-content"} {
		if bytes.Contains(raw, []byte(word)) {
			t.Fatalf("unexpected private field: %s", word)
		}
	}
	if _, _, err := topic.target("hidden-parent"); err == nil {
		t.Fatal("hidden parent actionable")
	}
}

func TestProgramValidation(t *testing.T) {
	if district("Kec. Tembalang") != "Tembalang" || district("Bukan wilayah") != "" {
		t.Fatal("unknown district accepted")
	}
	if validText("x\x00", 1, 4) || validText(strings.Repeat("a", 501), 1, 500) {
		t.Fatal("bad length or NUL accepted")
	}
	in := programInput{Kind: "campaign", Title: "Hari Hijau", Description: "Aksi kebersihan terjadwal.", District: "Semarang Barat"}
	if in.validate() == nil {
		t.Fatal("zero-quota campaign accepted")
	}
	in.Quota = 20
	if err := in.validate(); err != nil {
		t.Fatal(err)
	}
}

type jsonBody = map[string]any
type communityClient struct {
	t      *testing.T
	origin string
	http   *http.Client
}

func (c communityClient) request(path string, body jsonBody, want int) string {
	c.t.Helper()
	var reader io.Reader
	method := http.MethodGet
	if body != nil {
		method = http.MethodPost
		b, err := json.Marshal(body)
		if err != nil {
			c.t.Fatal(err)
		}
		reader = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, c.origin+"/api/v1/"+path, reader)
	if err != nil {
		c.t.Fatal(err)
	}
	req.Header.Set("Origin", c.origin)
	req.Header.Set("Content-Type", "application/json")
	res, err := c.http.Do(req)
	if err != nil {
		c.t.Fatal(err)
	}
	defer res.Body.Close()
	b, err := io.ReadAll(res.Body)
	if err != nil {
		c.t.Fatal(err)
	}
	if res.StatusCode != want {
		c.t.Fatalf("%s %s: expected %d, received %d: %s", method, path, want, res.StatusCode, b)
	}
	return string(b)
}
func parse[T any](t *testing.T, text string) T {
	t.Helper()
	var data T
	if err := json.Unmarshal([]byte(text), &data); err != nil {
		t.Fatal(err)
	}
	return data
}

// TEST_DATABASE_URL must point at an isolated PostgreSQL instance. Logs and
// notification rows are intentionally retained for inspection in that instance.
func TestCommunityPostgreSQL(t *testing.T) {
	dsn := os.Getenv("TEST_DATABASE_URL")
	if dsn == "" {
		t.Skip("set TEST_DATABASE_URL to a disposable PostgreSQL database")
	}
	t.Setenv("CIVORA_ORIGIN", "")
	ctx, cancel := context.WithTimeout(context.Background(), 30*time.Second)
	defer cancel()
	store, err := platform.OpenStore(ctx, dsn)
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
	newClient := func(role string) communityClient {
		jar, err := cookiejar.New(nil)
		if err != nil {
			t.Fatal(err)
		}
		client := communityClient{t, ts.URL, &http.Client{Jar: jar, Timeout: 20 * time.Second}}
		if role != "" {
			username := platform.NewID("test-")
			password := platform.NewID("test-only-")
			_, err := app.CreateUser(platform.User{Username: username, DisplayName: "Private Display Name", Role: role}, password)
			if err != nil {
				t.Fatal(err)
			}
			client.request("auth/login", jsonBody{"username": username, "password": password}, 200)
		}
		return client
	}
	guest, warga, other, admin := newClient(""), newClient("warga"), newClient("warga"), newClient("admin")
	programEndpoint := "community/programs"
	programInfo := jsonBody{"kind": "campaign", "title": "Kegiatan lingkungan", "district": "Tembalang", "description": "Jadwal layanan sukarela untuk uji internal.", "quota": 1}
	warga.request(programEndpoint, programInfo, 403)
	pv := parse[struct {
		Program programView `json:"program"`
	}](t, admin.request(programEndpoint, programInfo, 201)).Program
	if pv.ID == "" || pv.Quota != 1 {
		t.Fatal("unexpected program view")
	}
	memberPath := programEndpoint + "/" + pv.ID + "/"
	guest.request(memberPath+"join", jsonBody{}, 401)
	warga.request(memberPath+"join", jsonBody{}, 200)
	warga.request(memberPath+"join", jsonBody{}, 200)
	other.request(memberPath+"join", jsonBody{}, 409)
	membership := func(client communityClient) programView {
		payload := client.request(programEndpoint, nil, 200)
		if strings.Contains(payload, "members") {
			t.Fatal("member directory leaked")
		}
		for _, item := range parse[struct {
			Items []programView `json:"items"`
		}](t, payload).Items {
			if item.ID == pv.ID {
				return item
			}
		}
		t.Fatal("program missing")
		return programView{}
	}
	if !membership(warga).Joined || membership(other).Joined || membership(guest).Count != 1 {
		t.Fatal("account scoping mismatch")
	}
	admin.request(memberPath+"close", jsonBody{}, 200)
	warga.request(memberPath+"leave", jsonBody{}, 200)
	other.request(memberPath+"join", jsonBody{}, 409)
	admin.request(memberPath+"open", jsonBody{}, 200)
	other.request(memberPath+"join", jsonBody{}, 200)

	endpoint := "community/topics"
	payload := jsonBody{"title": "Usulan kegiatan umum warga", "body": "Contoh diskusi portal untuk pengujian internal.", "district": "Kec. Tembalang"}
	topicID := parse[struct {
		Topic publicTopic `json:"topic"`
	}](t, warga.request(endpoint, payload, 201)).Topic.ID
	path := endpoint + "/" + topicID
	parentID := parse[struct {
		Comment publicComment `json:"comment"`
	}](t, other.request(path+"/comments", jsonBody{"text": "Parent visibility marker"}, 201)).Comment.ID
	warga.request(path+"/comments", jsonBody{"text": "Valid child reply stays visible.", "parentId": parentID}, 201)
	other.request(path+"/support", jsonBody{"supported": true}, 200)
	other.request(path+"/flag", jsonBody{"reason": "Private reason topic"}, 200)
	warga.request(path+"/flag", jsonBody{"reason": "Private reason comment", "commentId": parentID}, 200)
	warga.request(path+"/flag", jsonBody{"reason": "Private reason comment", "commentId": parentID}, 200)
	queue := "community/moderation"
	guest.request(queue, nil, 401)
	other.request(queue, nil, 403)
	pending := func() []moderationView {
		all := parse[struct {
			Items []moderationView `json:"items"`
		}](t, admin.request(queue, nil, 200))
		out := []moderationView{}
		for _, c := range all.Items {
			if c.TopicID == topicID {
				out = append(out, c)
			}
		}
		return out
	}
	tasks := pending()
	if len(tasks) != 2 {
		t.Fatalf("want 2 targets, got %d", len(tasks))
	}
	for _, task := range tasks {
		if len(task.Reasons) != 1 {
			t.Fatal("duplicate flag was not coalesced")
		}
		decision := "keep"
		if task.Kind == "comment" {
			decision = "hide"
		}
		d := jsonBody{"action": decision, "reason": "Private moderator resolution"}
		actorPath := queue + "/" + task.ID
		admin.request(actorPath, d, 200)
		admin.request(actorPath, d, 409)
	}
	if len(pending()) != 0 {
		t.Fatal("closed cases still pending")
	}
	public := guest.request(path, nil, 200)
	if !strings.Contains(public, "Valid child reply") || !strings.Contains(public, "Usulan kegiatan") {
		t.Fatal("child reply or topic lost")
	}
	for _, marker := range []string{parentID, "Parent visibility marker", "Private", "actorId", "supporters", "reporterId"} {
		if strings.Contains(public, marker) {
			t.Fatalf("non-public marker: %s", marker)
		}
	}
	if !strings.Contains(other.request("notifications", nil, 200), "Hasil moderasi") {
		t.Fatal("flagger did not receive a decision")
	}
	other.request(path+"/flag", jsonBody{"reason": "Review topic again"}, 200)
	child := parse[struct {
		Comments []publicComment `json:"comments"`
	}](t, public).Comments[0]
	warga.request(path+"/flag", jsonBody{"reason": "Review surviving child", "commentId": child.ID}, 200)
	if len(pending()) != 2 {
		t.Fatal("incorrect queue before hiding topic")
	}
	for _, task := range pending() {
		if task.Kind == "topic" {
			admin.request(queue+"/"+task.ID, jsonBody{"action": "hide", "reason": "Parent hidden decision"}, 200)
		}
	}
	if len(pending()) != 0 {
		t.Fatal("orphaned flag after topic removal")
	}
	guest.request(path, nil, 404)
	if strings.Contains(guest.request(endpoint, nil, 200), topicID) {
		t.Fatal("hidden topic in public feed")
	}
	t.Log("PostgreSQL: scoped enrollment, topic + reply + flag + independent and parent moderation workflows passed")
}
