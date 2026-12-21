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


func createAppointmentType(t *testing.T, router http.Handler, input gen.AppointmentTypeInput) gen.AppointmentType {
	t.Helper()
	rec := doRequest(t, router, http.MethodPost, "/api/appointment-types", input)
	if rec.Code != http.StatusCreated {
		t.Fatalf("create appointment type: expected status %d, got %d: %s", http.StatusCreated, rec.Code, rec.Body.String())
	}
	return decodeJSON[gen.AppointmentType](t, rec)
}

func newClockedRouter(t *testing.T, workingHours config.WorkingHours, now func() time.Time) http.Handler {
	t.Helper()
	return newRouter(store.NewMemoryStore(workingHours, store.WithClock(now)))
}

func listSlotsForDate(
	t *testing.T,
	router http.Handler,
	date time.Time,
	appointmentTypeId string,
) *httptest.ResponseRecorder {
	t.Helper()
	path := "/api/dates/" + date.Format("2006-01-02") + "/slots?appointmentTypeId=" + appointmentTypeId
	return doRequest(t, router, http.MethodGet, path, nil)
}

func TestListSlotsTilesWorkingDayWithStatuses(t *testing.T) {
	now := time.Date(2026, time.December, 21, 10, 0, 0, 0, time.Local)
	router := newClockedRouter(t, nineToSix(), func() time.Time { return now })
	appointmentType := createAppointmentType(t, router, gen.AppointmentTypeInput{
		Name:            "Deep dive",
		Description:     "Fifty minute call",
		DurationMinutes: 50,
	})
	date := time.Date(2026, time.December, 23, 0, 0, 0, 0, time.Local)

	rec := listSlotsForDate(t, router, date, appointmentType.Id)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, rec.Code, rec.Body.String())
	}

	slots := decodeJSON[[]gen.Slot](t, rec)
	expectedStartMinutes := []int{
		9 * 60, 9*60 + 50, 10*60 + 40, 11*60 + 30, 12*60 + 20,
		13*60 + 10, 14 * 60, 14*60 + 50, 15*60 + 40, 16*60 + 30,
	}
	if len(slots) != len(expectedStartMinutes) {
		t.Fatalf("expected %d slots, got %d: %s", len(expectedStartMinutes), len(slots), rec.Body.String())
	}

	for i, slot := range slots {
		expectedStart := date.Add(time.Duration(expectedStartMinutes[i]) * time.Minute)
		if !slot.StartsAt.Equal(expectedStart) {
			t.Errorf("slot %d: expected startsAt %s, got %s", i, expectedStart, slot.StartsAt)
		}
		if slot.StartsAt.Location() != time.UTC {
			t.Errorf("slot %d: expected UTC startsAt on the wire, got %s", i, slot.StartsAt)
		}
		if slot.DurationMinutes != 50 {
			t.Errorf("slot %d: expected duration 50, got %d", i, slot.DurationMinutes)
		}
		if slot.AppointmentTypeId != appointmentType.Id {
			t.Errorf("slot %d: expected type id %q, got %q", i, appointmentType.Id, slot.AppointmentTypeId)
		}
		if slot.Status != gen.Free {
			t.Errorf("slot %d: expected status %q, got %q", i, gen.Free, slot.Status)
		}
		expectedID := appointmentType.Id + "/" + expectedStart.UTC().Format(time.RFC3339)
		if slot.Id != expectedID {
			t.Errorf("slot %d: expected id %q, got %q", i, expectedID, slot.Id)
		}
		if i > 0 {
			prev := slots[i-1]
			prevEnd := prev.StartsAt.Add(time.Duration(prev.DurationMinutes) * time.Minute)
			if !prevEnd.Equal(slot.StartsAt) {
				t.Errorf(
					"slot %d: expected back-to-back tiling, previous ends %s, next starts %s",
					i,
					prevEnd,
					slot.StartsAt,
				)
			}
		}
	}

	last := slots[len(slots)-1]
	lastEnd := last.StartsAt.Add(time.Duration(last.DurationMinutes) * time.Minute)
	expectedLastEnd := date.Add(17*time.Hour + 20*time.Minute)
	if !lastEnd.Equal(expectedLastEnd) {
		t.Errorf("expected last slot to end at %s, got %s", expectedLastEnd, lastEnd)
	}
}

func TestListSlotsThirtyMinuteTypeFillsDayUntilWorkEnd(t *testing.T) {
	now := time.Date(2026, time.December, 21, 10, 0, 0, 0, time.Local)
	router := newClockedRouter(t, nineToSix(), func() time.Time { return now })
	appointmentType := createAppointmentType(t, router, gen.AppointmentTypeInput{
		Name:            "Intro",
		Description:     "Thirty minute call",
		DurationMinutes: 30,
	})
	date := time.Date(2026, time.December, 23, 0, 0, 0, 0, time.Local)

	rec := listSlotsForDate(t, router, date, appointmentType.Id)
	if rec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, rec.Code, rec.Body.String())
	}
	slots := decodeJSON[[]gen.Slot](t, rec)
	if len(slots) != 18 {
		t.Fatalf("expected 18 slots, got %d", len(slots))
	}
	firstStart := date.Add(9 * time.Hour)
	if !slots[0].StartsAt.Equal(firstStart) {
		t.Errorf("expected first slot at %s, got %s", firstStart, slots[0].StartsAt)
	}
	last := slots[len(slots)-1]
	lastEnd := last.StartsAt.Add(30 * time.Minute)
	workEnd := date.Add(18 * time.Hour)
	if !lastEnd.Equal(workEnd) {
		t.Errorf("expected last slot to end at %s, got %s", workEnd, lastEnd)
	}
}

func TestListSlotsOmitsPastDaysAndElapsedSlots(t *testing.T) {
	now := time.Date(2026, time.December, 21, 10, 0, 0, 0, time.Local)
	router := newClockedRouter(t, nineToSix(), func() time.Time { return now })
	appointmentType := createAppointmentType(t, router, gen.AppointmentTypeInput{
		Name:            "Call",
		Description:     "Thirty minute call",
		DurationMinutes: 30,
	})

	yesterday := time.Date(2026, time.December, 20, 0, 0, 0, 0, time.Local)
	pastRec := listSlotsForDate(t, router, yesterday, appointmentType.Id)
	if pastRec.Code != http.StatusOK {
		t.Fatalf("past day: expected status %d, got %d", http.StatusOK, pastRec.Code)
	}
	if slots := decodeJSON[[]gen.Slot](t, pastRec); len(slots) != 0 {
		t.Fatalf("expected no slots for a past day, got %d", len(slots))
	}

	today := time.Date(2026, time.December, 21, 0, 0, 0, 0, time.Local)
	todayRec := listSlotsForDate(t, router, today, appointmentType.Id)
	if todayRec.Code != http.StatusOK {
		t.Fatalf("today: expected status %d, got %d", http.StatusOK, todayRec.Code)
	}
	todaySlots := decodeJSON[[]gen.Slot](t, todayRec)
	if len(todaySlots) != 15 {
		t.Fatalf("expected 15 remaining slots today, got %d", len(todaySlots))
	}
	firstRemaining := today.Add(10*time.Hour + 30*time.Minute)
	if !todaySlots[0].StartsAt.Equal(firstRemaining) {
		t.Errorf("expected first remaining slot at %s, got %s", firstRemaining, todaySlots[0].StartsAt)
	}
}

func TestListSlotsWindowIsFourteenDaysAndShifts(t *testing.T) {
	now := time.Date(2026, time.December, 21, 10, 0, 0, 0, time.Local)
	router := newClockedRouter(t, nineToSix(), func() time.Time { return now })
	appointmentType := createAppointmentType(t, router, gen.AppointmentTypeInput{
		Name:            "Call",
		Description:     "Thirty minute call",
		DurationMinutes: 30,
	})

	lastWindowDay := time.Date(2027, time.January, 3, 0, 0, 0, 0, time.Local) // today + 13
	firstOutsideDay := lastWindowDay.AddDate(0, 0, 1)

	if rec := listSlotsForDate(t, router, lastWindowDay, appointmentType.Id); rec.Code != http.StatusOK {
		t.Fatalf("last window day: expected status %d, got %d", http.StatusOK, rec.Code)
	} else if slots := decodeJSON[[]gen.Slot](t, rec); len(slots) != 18 {
		t.Fatalf("expected 18 slots on the last window day, got %d", len(slots))
	}
	if rec := listSlotsForDate(t, router, firstOutsideDay, appointmentType.Id); rec.Code != http.StatusOK {
		t.Fatalf("outside day: expected status %d, got %d", http.StatusOK, rec.Code)
	} else if slots := decodeJSON[[]gen.Slot](t, rec); len(slots) != 0 {
		t.Fatalf("expected no slots outside the window, got %d", len(slots))
	}

	// The window shifts with time: the next day opens a new date on the right
	// and drops the previous day on the left.
	now = time.Date(2026, time.December, 22, 10, 0, 0, 0, time.Local)
	previousToday := time.Date(2026, time.December, 21, 0, 0, 0, 0, time.Local)
	if rec := listSlotsForDate(t, router, previousToday, appointmentType.Id); rec.Code != http.StatusOK {
		t.Fatalf("previous today: expected status %d, got %d", http.StatusOK, rec.Code)
	} else if slots := decodeJSON[[]gen.Slot](t, rec); len(slots) != 0 {
		t.Fatalf("expected the previous day to leave the window after shift, got %d slots", len(slots))
	}
	if rec := listSlotsForDate(t, router, firstOutsideDay, appointmentType.Id); rec.Code != http.StatusOK {
		t.Fatalf("new window day: expected status %d, got %d", http.StatusOK, rec.Code)
	} else if slots := decodeJSON[[]gen.Slot](t, rec); len(slots) != 18 {
		t.Fatalf("expected 18 slots on the newly opened day, got %d", len(slots))
	}
}

func TestListSlotsUnknownAppointmentTypeReturnsEmptyList(t *testing.T) {
	now := time.Date(2026, time.December, 21, 10, 0, 0, 0, time.Local)
	router := newClockedRouter(t, nineToSix(), func() time.Time { return now })
	date := time.Date(2026, time.December, 23, 0, 0, 0, 0, time.Local)

	rec := listSlotsForDate(t, router, date, "missing-type")
	if rec.Code != http.StatusOK {
		t.Fatalf("expected status %d, got %d: %s", http.StatusOK, rec.Code, rec.Body.String())
	}
	if slots := decodeJSON[[]gen.Slot](t, rec); len(slots) != 0 {
		t.Fatalf("expected no slots for an unknown appointment type, got %d", len(slots))
	}
}
