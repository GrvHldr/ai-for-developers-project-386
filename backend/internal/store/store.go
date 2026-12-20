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
	// ListAppointmentTypes returns all appointment types.
	ListAppointmentTypes(ctx context.Context) ([]gen.AppointmentType, error)
	// ListSlots returns free slots for the given date and appointment type.
	ListSlots(ctx context.Context, date openapi_types.Date, appointmentTypeId string) ([]gen.Slot, error)
	// ListAppointments returns booked appointments.
	ListAppointments(ctx context.Context) ([]gen.Appointment, error)
	// CreateAppointmentType stores a new appointment type.
	CreateAppointmentType(ctx context.Context, input gen.AppointmentTypeInput) (gen.AppointmentType, error)
	// CreateBooking reserves a slot and records the resulting appointment.
	CreateBooking(ctx context.Context, input gen.BookingInput) (gen.Appointment, error)
}

// memoryStore is the in-memory implementation of Store.
type memoryStore struct{}

// NewMemoryStore creates an empty in-memory store.
func NewMemoryStore() Store {
	return &memoryStore{}
}

// ListAppointmentTypes returns all appointment types.
func (s *memoryStore) ListAppointmentTypes(_ context.Context) ([]gen.AppointmentType, error) {
	// TODO: return appointment types created by the calendar owner.
	return []gen.AppointmentType{}, nil
}

// ListSlots returns free slots for the given date and appointment type.
func (s *memoryStore) ListSlots(_ context.Context, _ openapi_types.Date, _ string) ([]gen.Slot, error) {
	// TODO: generate a contiguous grid of slots from the appointment type
	// duration and the owner's working hours, from OWNER_WORK_START to
	// OWNER_WORK_END, excluding intervals already taken by appointments
	// and slots that have already passed.
	return []gen.Slot{}, nil
}

// ListAppointments returns booked appointments.
func (s *memoryStore) ListAppointments(_ context.Context) ([]gen.Appointment, error) {
	// TODO: return upcoming appointments created from confirmed bookings.
	return []gen.Appointment{}, nil
}

// CreateAppointmentType stores a new appointment type.
func (s *memoryStore) CreateAppointmentType(_ context.Context, _ gen.AppointmentTypeInput) (gen.AppointmentType, error) {
	// TODO: validate input, assign a stable id and persist the appointment type.
	return gen.AppointmentType{}, ErrNotImplemented
}

// CreateBooking reserves a slot and records the resulting appointment.
func (s *memoryStore) CreateBooking(_ context.Context, _ gen.BookingInput) (gen.Appointment, error) {
	// TODO: reserve the slot atomically so that appointments never overlap,
	// even when multiple guests request the same slot concurrently.
	return gen.Appointment{}, ErrNotImplemented
}
