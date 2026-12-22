package web_test

import (
	"net/http"
	"net/http/httptest"
	"os"
	"path/filepath"
	"strings"
	"testing"

	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/web"
)

// writeSite creates a fake built frontend in a temp directory.
func writeSite(t *testing.T) string {
	t.Helper()
	dir := t.TempDir()
	files := map[string]string{
		"index.html":    "<!doctype html><title>calendar</title>",
		"assets/app.js": "console.log('ok')",
	}
	for name, content := range files {
		path := filepath.Join(dir, filepath.FromSlash(name))
		if err := os.MkdirAll(filepath.Dir(path), 0o755); err != nil {
			t.Fatalf("MkdirAll %s: %v", name, err)
		}
		if err := os.WriteFile(path, []byte(content), 0o644); err != nil {
			t.Fatalf("WriteFile %s: %v", name, err)
		}
	}
	return dir
}

func TestHandlerServesSite(t *testing.T) {
	dir := writeSite(t)
	handler := web.Handler(dir)

	cases := []struct {
		name           string
		method         string
		path           string
		wantStatus     int
		wantBodySubstr string
	}{
		{name: "root", method: http.MethodGet, path: "/", wantStatus: http.StatusOK, wantBodySubstr: "calendar"},
		{name: "spa route falls back to index", method: http.MethodGet, path: "/book", wantStatus: http.StatusOK, wantBodySubstr: "calendar"},
		{name: "nested spa route falls back to index", method: http.MethodGet, path: "/admin/types", wantStatus: http.StatusOK, wantBodySubstr: "calendar"},
		{name: "existing asset", method: http.MethodGet, path: "/assets/app.js", wantStatus: http.StatusOK, wantBodySubstr: "console.log"},
		{name: "head request", method: http.MethodHead, path: "/book", wantStatus: http.StatusOK},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := httptest.NewRecorder()
			handler.ServeHTTP(rec, httptest.NewRequest(tc.method, tc.path, nil))

			if rec.Code != tc.wantStatus {
				t.Errorf("expected status %d, got %d", tc.wantStatus, rec.Code)
			}
			if body := rec.Body.String(); !strings.Contains(body, tc.wantBodySubstr) {
				t.Errorf("expected body to contain %q, got %q", tc.wantBodySubstr, body)
			}
		})
	}
}

func TestHandlerRejectsNonGET(t *testing.T) {
	handler := web.Handler(writeSite(t))

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodPost, "/book", nil))

	if rec.Code != http.StatusMethodNotAllowed {
		t.Errorf("expected status %d, got %d", http.StatusMethodNotAllowed, rec.Code)
	}
}

func TestHandlerRejectsPathTraversal(t *testing.T) {
	dir := writeSite(t)
	secret := filepath.Join(dir, "secret.txt")
	if err := os.WriteFile(secret, []byte("top secret"), 0o644); err != nil {
		t.Fatalf("WriteFile secret: %v", err)
	}
	handler := web.Handler(dir)

	rec := httptest.NewRecorder()
	handler.ServeHTTP(rec, httptest.NewRequest(http.MethodGet, "/../../secret.txt", nil))

	if body := rec.Body.String(); strings.Contains(body, "top secret") {
		t.Fatalf("traversal escaped the web root, served %q", body)
	}
	// http.ServeFile rejects raw paths with ".." segments outright.
	if rec.Code != http.StatusBadRequest {
		t.Errorf("expected status %d, got %d", http.StatusBadRequest, rec.Code)
	}
}
