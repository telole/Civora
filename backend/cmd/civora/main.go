// Command civora serves the live app and the versioned API from one origin.
package main

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"io/fs"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"path"
	"strings"
	"syscall"
	"time"

	"civora/backend/internal/community"
	"civora/backend/internal/platform"
	"civora/backend/internal/reports"
	"civora/backend/internal/services"
)

func env(key, fallback string) string {
	if v := strings.TrimSpace(os.Getenv(key)); v != "" {
		return v
	}
	return fallback
}

func staticHandler(root fs.FS) http.Handler {
	files := http.FileServerFS(root)
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method != http.MethodGet && r.Method != http.MethodHead {
			w.Header().Set("Allow", "GET, HEAD")
			http.Error(w, "Method not allowed", http.StatusMethodNotAllowed)
			return
		}
		name := strings.TrimPrefix(r.URL.Path, "/")
		if name == "" {
			name = "index.html"
		} else if name != path.Clean(name) || !fs.ValidPath(name) || strings.Contains(name, "\\") {
			http.NotFound(w, r)
			return
		}
		for _, part := range strings.Split(name, "/") {
			if strings.HasPrefix(part, ".") {
				http.NotFound(w, r)
				return
			}
		}
		info, err := fs.Stat(root, name)
		if err != nil || info.IsDir() {
			http.NotFound(w, r)
			return
		}
		if name == "index.html" {
			data, e := fs.ReadFile(root, name)
			if e != nil {
				http.NotFound(w, r)
				return
			}
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-cache")
			w.Header().Set("Content-Length", fmt.Sprint(len(data)))
			if r.Method != http.MethodHead {
				_, _ = w.Write(data)
			}
			return
		}
		// The app also ships some non-fingerprinted paths. Require revalidation
		// rather than risking a deploy that combines incompatible assets.
		w.Header().Set("Cache-Control", "no-cache")
		files.ServeHTTP(w, r)
	})
}

func checkLiveBuild(root fs.FS) error {
	info, err := fs.Stat(root, "index.html")
	if err != nil || info.IsDir() {
		return errors.New("live web build not found; set CIVORA_STATIC_DIR")
	}
	raw, err := fs.ReadFile(root, "civora-live.json")
	var build struct {
		Mode string `json:"mode"`
		API  string `json:"api"`
	}
	if err != nil || json.Unmarshal(raw, &build) != nil || build.Mode != "live" || build.API != "/api/v1" {
		return errors.New("wrong static build; run npm run build:live before serving")
	}
	if _, err := fs.Stat(root, "assets/app"); err == nil || !errors.Is(err, fs.ErrNotExist) {
		return errors.New("the live build must not contain demo workflow scripts")
	}
	return nil
}

func securityHeaders(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		h := w.Header()
		h.Set("X-Content-Type-Options", "nosniff")
		h.Set("Referrer-Policy", "strict-origin-when-cross-origin")
		h.Set("X-Frame-Options", "DENY")
		h.Set("Cross-Origin-Opener-Policy", "same-origin")
		h.Set("Content-Security-Policy", "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://*.tile.openstreetmap.org https://tile.openstreetmap.org https://server.arcgisonline.com; font-src 'self'; connect-src 'self' https://nominatim.openstreetmap.org; form-action 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'")
		if strings.HasPrefix(r.URL.Path, "/api/") {
			h.Set("Cache-Control", "no-store")
		}
		next.ServeHTTP(w, r)
	})
}

func run(ctx context.Context) error {
	if err := platform.ValidateOrigin(os.Getenv("CIVORA_ORIGIN")); err != nil {
		return err
	}
	dsn, err := platform.DatabaseURL()
	if err != nil {
		return err
	}
	staticPath := env("CIVORA_STATIC_DIR", "./dist")
	root := os.DirFS(staticPath)
	if err := checkLiveBuild(root); err != nil {
		return err
	}
	openCtx, cancel := context.WithTimeout(ctx, 30*time.Second)
	store, err := platform.OpenStore(openCtx, dsn)
	cancel()
	if err != nil {
		return errors.New("cannot open PostgreSQL or apply CIVORA migrations; verify credentials and database connectivity")
	}
	defer store.Close()
	app := platform.NewApp(store)
	api := http.NewServeMux()
	app.Register(api)
	reports.Register(api, app)
	services.Register(api, app)
	community.Register(api, app)
	// Avoid serving the SPA for an unknown API path.
	api.HandleFunc("/api/", func(w http.ResponseWriter, r *http.Request) {
		platform.Error(w, http.StatusNotFound, "Rute API tidak ditemukan")
	})

	mux := http.NewServeMux()
	mux.Handle("/api/", app.Protect(api))
	mux.HandleFunc("GET /healthz", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Cache-Control", "no-store")
		platform.JSON(w, http.StatusOK, map[string]string{"status": "ok"})
	})
	mux.HandleFunc("GET /readyz", func(w http.ResponseWriter, r *http.Request) {
		check, cancel := context.WithTimeout(r.Context(), 2*time.Second)
		defer cancel()
		w.Header().Set("Cache-Control", "no-store")
		if err := store.Ping(check); err != nil {
			platform.JSON(w, http.StatusServiceUnavailable, map[string]string{"status": "unavailable"})
			return
		}
		platform.JSON(w, http.StatusOK, map[string]string{"status": "ready"})
	})
	mux.Handle("/", staticHandler(root))
	server := &http.Server{Addr: env("CIVORA_LISTEN", ":8080"), Handler: securityHeaders(mux),
		ReadHeaderTimeout: 5 * time.Second, ReadTimeout: 30 * time.Second, WriteTimeout: 45 * time.Second,
		IdleTimeout: 75 * time.Second, MaxHeaderBytes: 64 << 10,
	}
	stopped := make(chan error, 1)
	go func() {
		slog.Info("CIVORA live server listening", "addr", server.Addr)
		stopped <- server.ListenAndServe()
	}()
	select {
	case err := <-stopped:
		if errors.Is(err, http.ErrServerClosed) {
			return nil
		}
		return err
	case <-ctx.Done():
		stopCtx, cancel := context.WithTimeout(context.Background(), 20*time.Second)
		defer cancel()
		return server.Shutdown(stopCtx)
	}
}

func main() {
	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()
	if err := run(ctx); err != nil {
		slog.Error("CIVORA stopped", "error", err.Error())
		os.Exit(1)
	}
}
