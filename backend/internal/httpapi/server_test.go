package httpapi_test

import (
	"bytes"
	"context"
	"encoding/json"
	"errors"
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/go-chi/chi/v5"

	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/config"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi/gen"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/store"
)

func newRouter(s store.Store) http.Handler {
	api := httpapi.NewServer(s)
	router := chi.NewRouter()
	router.Route("/api", func(sub chi.Router) {
		gen.HandlerFromMux(api, sub)
	})
	return router
}

func newTestRouter(t *testing.T, workingHours config.WorkingHours) http.Handler {
	t.Helper()
	return newRouter(store.NewMemoryStore(workingHours))
}

func nineToSix() config.WorkingHours {
	return config.WorkingHours{Start: 9 * time.Hour, End: 18 * time.Hour}
}

func doRequest(t *testing.T, router http.Handler, method, path string, body any) *httptest.ResponseRecorder {
	t.Helper()
	var payload []byte
	switch v := body.(type) {
	case nil:
	case string:
		payload = []byte(v)
	default:
		var err error
		payload, err = json.Marshal(v)
		if err != nil {
			t.Fatalf("failed to encode request body: %v", err)
		}
	}
	req := httptest.NewRequest(method, path, bytes.NewReader(payload))
	if body != nil {
		req.Header.Set("Content-Type", "application/json")
	}
	rec := httptest.NewRecorder()
	router.ServeHTTP(rec, req)
	return rec
}

func validInput() gen.AppointmentTypeInput {
	return gen.AppointmentTypeInput{
		Name:            "Intro call",
		Description:     "A short introduction call",
		DurationMinutes: 30,
	}
}

func decodeJSON[T any](t *testing.T, rec *httptest.ResponseRecorder) T {
	t.Helper()
	var out T
	if err := json.Unmarshal(rec.Body.Bytes(), &out); err != nil {
		t.Fatalf("failed to decode response body %q: %v", rec.Body.String(), err)
	}
	return out
}

type failingCreateAppointmentTypeStore struct {
	store.Store
	err error
}

func (s failingCreateAppointmentTypeStore) CreateAppointmentType(
	context.Context,
	gen.AppointmentTypeInput,
) (gen.AppointmentType, error) {
	return gen.AppointmentType{}, s.err
}

// TestHealthz checks that the API answers liveness probes.
func TestHealthz(t *testing.T) {
	router := newTestRouter(t, nineToSix())

	rec := doRequest(t, router, http.MethodGet, "/api/healthz", nil)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, rec.Code)
	}

	body := decodeJSON[gen.HealthStatus](t, rec)
	if body.Status != "ok" {
		t.Fatalf("expected status %q, got %q", "ok", body.Status)
	}
}

func TestListAppointmentTypesStartsEmpty(t *testing.T) {
	router := newTestRouter(t, nineToSix())

	rec := doRequest(t, router, http.MethodGet, "/api/appointment-types", nil)

	if rec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, rec.Code)
	}
	if strings.TrimSpace(rec.Body.String()) != "[]" {
		t.Fatalf("expected empty JSON array, got %q", rec.Body.String())
	}
}

func TestCreateAppointmentTypeReturnsCreatedType(t *testing.T) {
	router := newTestRouter(t, nineToSix())

	rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", validInput())

	if rec.Code != http.StatusCreated {
		t.Fatalf("expected status %d, got %d: %s", http.StatusCreated, rec.Code, rec.Body.String())
	}
	created := decodeJSON[gen.AppointmentType](t, rec)
	if created.Id == "" {
		t.Fatal("expected a non-empty id")
	}
	if strings.Contains(created.Id, "/") {
		t.Fatalf("id must not contain '/', got %q", created.Id)
	}
	if created.Name != "Intro call" || created.Description != "A short introduction call" {
		t.Errorf("unexpected fields in created type: %+v", created)
	}
	if created.DurationMinutes != 30 {
		t.Errorf("expected duration 30, got %d", created.DurationMinutes)
	}

	listRec := doRequest(t, router, http.MethodGet, "/api/appointment-types", nil)
	if listRec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d", http.StatusOK, listRec.Code)
	}
	listed := decodeJSON[[]gen.AppointmentType](t, listRec)
	if len(listed) != 1 || listed[0] != created {
		t.Fatalf("expected list to contain %+v, got %+v", created, listed)
	}
}

func TestCreateAppointmentTypeRejectsInvalidInput(t *testing.T) {
	cases := []struct {
		name            string
		mutate          func(*gen.AppointmentTypeInput)
		expectedMessage string
	}{
		{
			name:            "empty name",
			mutate:          func(in *gen.AppointmentTypeInput) { in.Name = "" },
			expectedMessage: "name must not be empty",
		},
		{
			name: "name too long",
			mutate: func(in *gen.AppointmentTypeInput) {
				in.Name = strings.Repeat("a", 101)
			},
			expectedMessage: "name must be at most 100 characters",
		},
		{
			name:            "whitespace description",
			mutate:          func(in *gen.AppointmentTypeInput) { in.Description = " \t " },
			expectedMessage: "description must not be empty",
		},
		{
			name: "description too long",
			mutate: func(in *gen.AppointmentTypeInput) {
				in.Description = strings.Repeat("a", 501)
			},
			expectedMessage: "description must be at most 500 characters",
		},
		{
			name:            "zero duration",
			mutate:          func(in *gen.AppointmentTypeInput) { in.DurationMinutes = 0 },
			expectedMessage: "durationMinutes must be at least 1",
		},
		{
			name:            "duration equal to working day",
			mutate:          func(in *gen.AppointmentTypeInput) { in.DurationMinutes = 540 },
			expectedMessage: "durationMinutes must be less than the working day length of 540 minutes",
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			router := newTestRouter(t, nineToSix())
			input := validInput()
			tc.mutate(&input)

			rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", input)

			if rec.Code != http.StatusBadRequest {
				t.Fatalf("expected status %d, got %d: %s", http.StatusBadRequest, rec.Code, rec.Body.String())
			}
			body := decodeJSON[gen.ErrorResponse](t, rec)
			if body.Message != tc.expectedMessage {
				t.Errorf("expected message %q, got %q", tc.expectedMessage, body.Message)
			}

			listRec := doRequest(t, router, http.MethodGet, "/api/appointment-types", nil)
			listed := decodeJSON[[]gen.AppointmentType](t, listRec)
			if len(listed) != 0 {
				t.Fatalf("expected invalid input not to be stored, got %+v", listed)
			}
		})
	}
}

func TestCreateAppointmentTypeRejectsMalformedBody(t *testing.T) {
	router := newTestRouter(t, nineToSix())

	rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", "{not json")

	if rec.Code != http.StatusBadRequest {
		t.Fatalf("expected status %d, got %d", http.StatusBadRequest, rec.Code)
	}
	body := decodeJSON[gen.ErrorResponse](t, rec)
	if body.Message != "invalid request body" {
		t.Errorf("expected message %q, got %q", "invalid request body", body.Message)
	}
}

func TestCreateAppointmentTypeHidesUnexpectedStoreErrors(t *testing.T) {
	const internalDetail = "database connection failed: secret detail"
	router := newRouter(failingCreateAppointmentTypeStore{err: errors.New(internalDetail)})

	rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", validInput())

	if rec.Code != http.StatusInternalServerError {
		t.Fatalf(
			"expected status %d, got %d: %s",
			http.StatusInternalServerError,
			rec.Code,
			rec.Body.String(),
		)
	}
	if ct := rec.Header().Get("Content-Type"); ct != "application/json" {
		t.Errorf("expected JSON content type, got %q", ct)
	}
	body := decodeJSON[gen.ErrorResponse](t, rec)
	if body.Message != "internal server error" {
		t.Errorf("expected generic error message, got %q", body.Message)
	}
	if strings.Contains(rec.Body.String(), internalDetail) {
		t.Fatalf("response leaked internal error: %s", rec.Body.String())
	}
}

func TestCreateAppointmentTypeAcceptsBoundaryValues(t *testing.T) {
	router := newTestRouter(t, nineToSix())

	cases := []struct {
		name  string
		input gen.AppointmentTypeInput
	}{
		{
			name: "minimum duration",
			input: gen.AppointmentTypeInput{
				Name:            "Quick chat",
				Description:     "One minute call",
				DurationMinutes: 1,
			},
		},
		{
			name: "maximum name, description and duration",
			input: gen.AppointmentTypeInput{
				Name:            strings.Repeat("я", 100),
				Description:     strings.Repeat("я", 500),
				DurationMinutes: 539,
			},
		},
	}

	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", tc.input)
			if rec.Code != http.StatusCreated {
				t.Fatalf("expected status %d, got %d: %s", http.StatusCreated, rec.Code, rec.Body.String())
			}
			created := decodeJSON[gen.AppointmentType](t, rec)
			if created.DurationMinutes != tc.input.DurationMinutes {
				t.Errorf("expected duration %d, got %d", tc.input.DurationMinutes, created.DurationMinutes)
			}
			if created.Name != tc.input.Name || created.Description != tc.input.Description {
				t.Errorf("unexpected created type: %+v", created)
			}
		})
	}
}

func TestCreateAppointmentTypeAllowsDuplicateNames(t *testing.T) {
	router := newTestRouter(t, nineToSix())

	for i := 0; i < 2; i++ {
		rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", validInput())
		if rec.Code != http.StatusCreated {
			t.Fatalf("create %d: expected status %d, got %d: %s", i, http.StatusCreated, rec.Code, rec.Body.String())
		}
	}

	listRec := doRequest(t, router, http.MethodGet, "/api/appointment-types", nil)
	listed := decodeJSON[[]gen.AppointmentType](t, listRec)
	if len(listed) != 2 {
		t.Fatalf("expected 2 types with duplicate names, got %d", len(listed))
	}
	if listed[0].Id == listed[1].Id {
		t.Fatalf("expected unique ids, got %q twice", listed[0].Id)
	}
}
