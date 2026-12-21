// Package store defines the persistence contract of the booking service.
//
// All data lives in process memory and is lost when the server restarts.
// The skeleton ships a placeholder implementation; domain logic
// (slot generation, overlap protection) will be added in later stages.
package store

import (
	"context"
	"errors"
	"fmt"
	"strings"
	"sync"
	"time"
	"unicode/utf8"

	"github.com/google/uuid"

	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/config"
	"github.com/GrvHldr/ai-for-developers-project-386/backend/internal/httpapi/gen"
	openapi_types "github.com/oapi-codegen/runtime/types"
)

const (
	maxAppointmentTypeNameLength        = 100
	maxAppointmentTypeDescriptionLength = 500
	bookingWindowDays                   = 14
)

// Option customizes the in-memory store during construction.
type Option func(*memoryStore)

// WithClock overrides the store clock, which is useful in tests.
func WithClock(now func() time.Time) Option {
	return func(s *memoryStore) {
		if now != nil {
			s.now = now
		}
	}
}

// ErrNotImplemented is returned by store operations that depend on
// domain logic which is not part of the skeleton.
var ErrNotImplemented = errors.New("not implemented yet")

// ValidationError reports invalid input that the caller should reject.
type ValidationError struct {
	// Message is a human-readable description of the validation failure.
	Message string
}

// Error implements the error interface.
func (e *ValidationError) Error() string {
	return e.Message
}

// Store defines the persistence contract of the booking service.
type Store interface {
	// ListAppointmentTypes returns all appointment types.
	ListAppointmentTypes(ctx context.Context) ([]gen.AppointmentType, error)
	// ListSlots returns all slots of the day for the given date and appointment type.
	ListSlots(ctx context.Context, date openapi_types.Date, appointmentTypeId string) ([]gen.Slot, error)
	// ListAppointments returns booked appointments.
	ListAppointments(ctx context.Context) ([]gen.Appointment, error)
	// CreateAppointmentType stores a new appointment type.
	CreateAppointmentType(ctx context.Context, input gen.AppointmentTypeInput) (gen.AppointmentType, error)
	// CreateBooking reserves a slot and records the resulting appointment.
	CreateBooking(ctx context.Context, input gen.BookingInput) (gen.Appointment, error)
}

// memoryStore is the in-memory implementation of Store.
type memoryStore struct {
	mu               sync.RWMutex
	workingHours     config.WorkingHours
	appointmentTypes []gen.AppointmentType
	now              func() time.Time
}

// NewMemoryStore creates an empty in-memory store with the given working hours.
func NewMemoryStore(workingHours config.WorkingHours, opts ...Option) Store {
	s := &memoryStore{
		workingHours:     workingHours,
		appointmentTypes: []gen.AppointmentType{},
		now:              time.Now,
	}
	for _, opt := range opts {
		opt(s)
	}
	return s
}

// ListAppointmentTypes returns all appointment types.
func (s *memoryStore) ListAppointmentTypes(_ context.Context) ([]gen.AppointmentType, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	types := make([]gen.AppointmentType, len(s.appointmentTypes))
	copy(types, s.appointmentTypes)
	return types, nil
}

// ListSlots returns all slots tiling the working day for the given date and
// appointment type, each marked as free or taken.
func (s *memoryStore) ListSlots(
	_ context.Context,
	date openapi_types.Date,
	appointmentTypeId string,
) ([]gen.Slot, error) {
	s.mu.RLock()
	defer s.mu.RUnlock()

	day := time.Date(date.Year(), date.Month(), date.Day(), 0, 0, 0, 0, time.Local)
	now := s.now()
	today := time.Date(now.Year(), now.Month(), now.Day(), 0, 0, 0, 0, time.Local)
	if day.Before(today) || !day.Before(today.AddDate(0, 0, bookingWindowDays)) {
		return []gen.Slot{}, nil
	}

	appointmentType, ok := s.findAppointmentTypeLocked(appointmentTypeId)
	if !ok {
		return []gen.Slot{}, nil
	}

	duration := time.Duration(appointmentType.DurationMinutes) * time.Minute
	workStart := day.Add(s.workingHours.Start)
	workEnd := day.Add(s.workingHours.End)

	slots := []gen.Slot{}
	for start := workStart; !start.Add(duration).After(workEnd); start = start.Add(duration) {
		if !start.After(now) {
			continue
		}
		slots = append(slots, gen.Slot{
			Id:                slotID(appointmentType.Id, start),
			AppointmentTypeId: appointmentType.Id,
			StartsAt:          start.UTC(),
			DurationMinutes:   appointmentType.DurationMinutes,
			Status:            gen.Free,
		})
	}
	return slots, nil
}

func (s *memoryStore) findAppointmentTypeLocked(id string) (gen.AppointmentType, bool) {
	for _, appointmentType := range s.appointmentTypes {
		if appointmentType.Id == id {
			return appointmentType, true
		}
	}
	return gen.AppointmentType{}, false
}

func slotID(appointmentTypeId string, start time.Time) string {
	return appointmentTypeId + "/" + start.UTC().Format(time.RFC3339)
}

// ListAppointments returns booked appointments.
func (s *memoryStore) ListAppointments(_ context.Context) ([]gen.Appointment, error) {
	// TODO: return upcoming appointments created from confirmed bookings.
	return []gen.Appointment{}, nil
}

// CreateAppointmentType validates and stores a new appointment type.
func (s *memoryStore) CreateAppointmentType(_ context.Context, input gen.AppointmentTypeInput) (gen.AppointmentType, error) {
	if err := validateAppointmentTypeInput(input, s.workingHours); err != nil {
		return gen.AppointmentType{}, err
	}

	appointmentType := gen.AppointmentType{
		Id:              uuid.NewString(),
		Name:            input.Name,
		Description:     input.Description,
		DurationMinutes: input.DurationMinutes,
	}

	s.mu.Lock()
	defer s.mu.Unlock()
	s.appointmentTypes = append(s.appointmentTypes, appointmentType)
	return appointmentType, nil
}

// CreateBooking reserves a slot and records the resulting appointment.
func (s *memoryStore) CreateBooking(_ context.Context, _ gen.BookingInput) (gen.Appointment, error) {
	// TODO: reserve the slot atomically so that appointments never overlap,
	// even when multiple guests request the same slot concurrently.
	return gen.Appointment{}, ErrNotImplemented
}

func validateAppointmentTypeInput(input gen.AppointmentTypeInput, workingHours config.WorkingHours) error {
	if strings.TrimSpace(input.Name) == "" {
		return &ValidationError{Message: "name must not be empty"}
	}
	if utf8.RuneCountInString(input.Name) > maxAppointmentTypeNameLength {
		return &ValidationError{
			Message: fmt.Sprintf("name must be at most %d characters", maxAppointmentTypeNameLength),
		}
	}
	if strings.TrimSpace(input.Description) == "" {
		return &ValidationError{Message: "description must not be empty"}
	}
	if utf8.RuneCountInString(input.Description) > maxAppointmentTypeDescriptionLength {
		return &ValidationError{
			Message: fmt.Sprintf(
				"description must be at most %d characters",
				maxAppointmentTypeDescriptionLength,
			),
		}
	}
	if input.DurationMinutes < 1 {
		return &ValidationError{Message: "durationMinutes must be at least 1"}
	}
	workingDayMinutes := int(workingHours.Duration() / time.Minute)
	if int(input.DurationMinutes) >= workingDayMinutes {
		return &ValidationError{
			Message: fmt.Sprintf(
				"durationMinutes must be less than the working day length of %d minutes",
				workingDayMinutes,
			),
		}
	}
	return nil
}
