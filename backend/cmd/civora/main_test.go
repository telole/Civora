package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
	"testing/fstest"
)

func fixture() fstest.MapFS {
	return fstest.MapFS{
		"index.html":       {Data: []byte("<title>CIVORA</title>")},
		"civora-live.json": {Data: []byte(`{"mode":"live","api":"/api/v1"}`)},
		"assets/app-X.js":  {Data: []byte("export{};")},
	}
}

func TestLiveBuildGuard(t *testing.T) {
	f := fixture()
	if err := checkLiveBuild(f); err != nil {
		t.Fatal(err)
	}
	f["assets/app/demo.js"] = &fstest.MapFile{Data: []byte("demo")}
	if err := checkLiveBuild(f); err == nil {
		t.Fatal("live guard served old demo scripts")
	}
	delete(f, "assets/app/demo.js")
	delete(f, "civora-live.json")
	if err := checkLiveBuild(f); err == nil {
		t.Fatal("live guard accepted missing marker")
	}
}

func TestStaticServing(t *testing.T) {
	h := securityHeaders(staticHandler(fixture()))
	for _, tc := range []struct {
		method, path string
		status       int
	}{
		{"GET", "/", 200}, {"GET", "/index.html", 200}, {"HEAD", "/", 200},
		{"GET", "/assets/app-X.js", 200}, {"POST", "/index.html", 405},
		{"GET", "/assets", 404}, {"GET", "/assets/missing.js", 404}, {"GET", "/.env", 404},
	} {
		rr := httptest.NewRecorder()
		h.ServeHTTP(rr, httptest.NewRequest(tc.method, tc.path, nil))
		if rr.Code != tc.status {
			t.Errorf("%s %s: got %d want %d", tc.method, tc.path, rr.Code, tc.status)
		}
		if rr.Header().Get("Content-Security-Policy") == "" {
			t.Error("no CSP")
		}
		if tc.method == http.MethodHead && rr.Body.Len() != 0 {
			t.Error("body on HEAD")
		}
	}
}
