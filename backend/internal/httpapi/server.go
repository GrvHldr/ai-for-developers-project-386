// Package httpapi implements the HTTP handlers of the booking API
// on top of the server interface generated from the OpenAPI contract.
package httpapi

import (
	"encoding/json"
	"net/http"

	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi/gen"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/store"
	openapi_types "github.com/oapi-codegen/runtime/types"
)

// Server implements the generated API contract.
//
// Read endpoints are wired to the in-memory store; write endpoints stay
// unimplemented until the booking domain logic is added.
type Server struct {
	store store.Store
}

// NewServer creates an API server backed by the given store.
func NewServer(s store.Store) *Server {
	return &Server{store: s}
}

// Healthz reports server liveness.
func (s *Server) Healthz(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, gen.HealthStatus{Status: "ok"})
}

// ListMeetingTypes returns all meeting types.
func (s *Server) ListMeetingTypes(w http.ResponseWriter, r *http.Request) {
	types, err := s.store.ListMeetingTypes(r.Context())
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, types)
}

// ListSlots returns free slots for the requested date.
func (s *Server) ListSlots(w http.ResponseWriter, r *http.Request, date openapi_types.Date, params gen.ListSlotsParams) {
	slots, err := s.store.ListSlots(r.Context(), date, params.MeetingTypeId)
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, slots)
}

// ListEvents returns booked events.
func (s *Server) ListEvents(w http.ResponseWriter, r *http.Request) {
	events, err := s.store.ListEvents(r.Context())
	if err != nil {
		http.Error(w, err.Error(), http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, events)
}

// CreateMeetingType is not implemented yet.
//
// TODO: decode the request body, validate the payload and persist
// the meeting type through the store.
func (s *Server) CreateMeetingType(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNotImplemented)
}

// CreateBooking is not implemented yet.
//
// TODO: decode the request body, reserve the slot through the store
// and return the created event.
func (s *Server) CreateBooking(w http.ResponseWriter, _ *http.Request) {
	w.WriteHeader(http.StatusNotImplemented)
}

// writeJSON serializes v as a JSON response with the given status code.
func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	// The header is already sent, so there is nothing left to do
	// but drop the encoding error.
	_ = json.NewEncoder(w).Encode(v)
}
