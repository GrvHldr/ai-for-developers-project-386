package httpapi_test

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"

	"github.com/go-chi/chi/v5"

	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi/gen"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/store"
)

// TestHealthz checks that the API answers liveness probes.
func TestHealthz(t *testing.T) {
	api := httpapi.NewServer(store.NewMemoryStore())

	router := chi.NewRouter()
	router.Route("/api", func(sub chi.Router) {
		gen.HandlerFromMux(api, sub)
	})

	req := httptest.NewRequest(http.MethodGet, "/api/healthz", nil)
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, rec.Code)
	}

	var body gen.HealthStatus
	if err := json.Unmarshal(rec.Body.Bytes(), &body); err != nil {
		t.Fatalf("failed to decode response body: %v", err)
	}
	if body.Status != "ok" {
		t.Fatalf("expected status %q, got %q", "ok", body.Status)
	}
}
