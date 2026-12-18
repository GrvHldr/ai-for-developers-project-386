// Package store defines the persistence contract of the booking service.
//
// All data lives in process memory and is lost when the server restarts.
// The skeleton ships a placeholder implementation; domain logic
// (slot generation, overlap protection) will be added in later stages.
package store

import (
	"context"
	"errors"

	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi/gen"
	openapi_types "github.com/oapi-codegen/runtime/types"
)

// ErrNotImplemented is returned by store operations that depend on
// domain logic which is not part of the skeleton.
var ErrNotImplemented = errors.New("not implemented yet")

// Store defines the persistence contract of the booking service.
type Store interface {
	// ListMeetingTypes returns all meeting types.
	ListMeetingTypes(ctx context.Context) ([]gen.MeetingType, error)
	// ListSlots returns free slots for the given date and meeting type.
	ListSlots(ctx context.Context, date openapi_types.Date, meetingTypeId string) ([]gen.Slot, error)
	// ListEvents returns booked events.
	ListEvents(ctx context.Context) ([]gen.Event, error)
	// CreateMeetingType stores a new meeting type.
	CreateMeetingType(ctx context.Context, input gen.MeetingTypeInput) (gen.MeetingType, error)
	// CreateBooking reserves a slot and records the resulting event.
	CreateBooking(ctx context.Context, input gen.BookingInput) (gen.Event, error)
}

// memoryStore is the in-memory implementation of Store.
type memoryStore struct{}

// NewMemoryStore creates an empty in-memory store.
func NewMemoryStore() Store {
	return &memoryStore{}
}

// ListMeetingTypes returns all meeting types.
func (s *memoryStore) ListMeetingTypes(_ context.Context) ([]gen.MeetingType, error) {
	// TODO: return meeting types created by the calendar owner.
	return []gen.MeetingType{}, nil
}

// ListSlots returns free slots for the given date and meeting type.
func (s *memoryStore) ListSlots(_ context.Context, _ openapi_types.Date, _ string) ([]gen.Slot, error) {
	// TODO: generate slots from the meeting type duration and the owner's
	// working hours, excluding intervals already taken by other events.
	return []gen.Slot{}, nil
}

// ListEvents returns booked events.
func (s *memoryStore) ListEvents(_ context.Context) ([]gen.Event, error) {
	// TODO: return events created from confirmed bookings.
	return []gen.Event{}, nil
}

// CreateMeetingType stores a new meeting type.
func (s *memoryStore) CreateMeetingType(_ context.Context, _ gen.MeetingTypeInput) (gen.MeetingType, error) {
	// TODO: validate input, assign a stable id and persist the meeting type.
	return gen.MeetingType{}, ErrNotImplemented
}

// CreateBooking reserves a slot and records the resulting event.
func (s *memoryStore) CreateBooking(_ context.Context, _ gen.BookingInput) (gen.Event, error) {
	// TODO: reserve the slot atomically so that events never overlap,
	// even when multiple guests request the same slot concurrently.
	return gen.Event{}, ErrNotImplemented
}
