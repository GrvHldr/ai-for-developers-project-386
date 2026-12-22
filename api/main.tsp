import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

/**
 * Call Booking Calendar API.
 *
 * A minimal booking service: the calendar owner publishes appointment
 * types, guests reserve free time slots without registration.
 */
@service(#{
  title: "Call Booking Calendar API",
})
@server("http://localhost:8080", "Local development server.")
namespace CallBookingCalendar;

/**
 * A kind of call that guests can book, defined by the calendar owner.
 */
model AppointmentType {
  /** Unique identifier assigned by the server. */
  id: string;

  /** Short human-readable name, for example "Intro call". */
  name: string;

  /** Free-form description shown to guests. */
  description: string;

  /** Duration of appointments of this type, in minutes. */
  durationMinutes: int32;
}

/**
 * Payload for creating a new appointment type (owner only).
 */
model AppointmentTypeInput {
  name: string;
  description: string;
  durationMinutes: int32;
}

/**
 * Availability state of a slot.
 */
enum SlotStatus {
  /** The slot is free and can be booked by a guest. */
  free: "free",

  /** The slot is already taken by an appointment. */
  taken: "taken",
}

/**
 * A time interval of the owner's working day generated from an appointment type.
 */
model Slot {
  /** Unique identifier of the slot. */
  id: string;

  /** Identifier of the appointment type the slot is derived from. */
  appointmentTypeId: string;

  /** Slot start time. */
  startsAt: utcDateTime;

  /** Slot duration in minutes, equal to the appointment type duration. */
  durationMinutes: int32;

  /** Whether the slot is free or already taken. */
  status: SlotStatus;
}

/**
 * An appointment created automatically when a guest reserves a slot.
 */
model Appointment {
  /** Unique identifier assigned by the server. */
  id: string;

  /** Identifier of the booked appointment type. */
  appointmentTypeId: string;

  /** Human-readable name of the booked appointment type. */
  appointmentTypeName: string;

  /** When the booking was created. */
  createdAt: utcDateTime;

  /** When the appointment starts. */
  startsAt: utcDateTime;

  /** Duration in minutes, inherited from the appointment type. */
  durationMinutes: int32;

  /** Guest name provided at booking time. */
  guestName: string;

  /** Guest email provided at booking time. */
  guestEmail: string;
}

/**
 * Payload used by a guest to reserve a free slot.
 */
model BookingInput {
  /** Identifier of the slot to reserve. */
  slotId: string;

  /** Guest name. */
  guestName: string;

  /** Guest email. */
  guestEmail: string;
}

/**
 * Liveness status reported by the health check endpoint.
 */
model HealthStatus {
  status: string;
}

/**
 * Error payload returned when a request cannot be processed.
 */
model ErrorResponse {
  /** Human-readable error message. */
  message: string;
}

/**
 * Machine-readable booking error codes.
 */
enum BookingErrorCode {
  /** The slot is no longer offered or was taken by another guest. */
  slotUnavailable: "slotUnavailable",
}

/**
 * Error payload returned when a booking cannot be created because the slot
 * is no longer available.
 */
model SlotUnavailableError {
  /** Machine-readable reason code. */
  code: BookingErrorCode;

  /** Human-readable error message. */
  message: string;
}

/** Liveness probe used by smoke tests. */
@route("/healthz")
@get
op healthz(): HealthStatus;

/** List all appointment types available for booking. */
@route("/appointment-types")
@get
op listAppointmentTypes(): AppointmentType[];

/** Create a new appointment type. Owner-only operation. */
@route("/appointment-types")
@post
op createAppointmentType(@body input: AppointmentTypeInput):
  | {
      @statusCode statusCode: 201;
      @body body: AppointmentType;
    }
  | {
      @statusCode statusCode: 400;
      @body body: ErrorResponse;
    };

/**
 * List all slots tiling the working day for a given date, each with its status.
 * Slots are derived from the appointment type duration and the owner's
 * working hours. Only dates inside the booking window have slots, and slots
 * that already started are omitted.
 */
@route("/dates/{date}/slots")
@get
op listSlots(@path date: plainDate, @query appointmentTypeId: string): Slot[];

/**
 * List dates in a range that have at least one free slot for an appointment
 * type. The range is intersected with the 14-day booking window; past dates,
 * elapsed slots, and days without any free slot are omitted.
 */
@route("/available-dates")
@get
op listAvailableDates(
  @query from: plainDate,
  @query to: plainDate,
  @query appointmentTypeId: string,
): plainDate[];

/**
 * Reserve a free slot on behalf of a guest.
 *
 * Returns 409 with code "slotUnavailable" when the slot is already taken or
 * is no longer offered (stale, out of the booking window, or unknown).
 */
@route("/bookings")
@post
op createBooking(@body input: BookingInput):
  | {
      @statusCode statusCode: 200;
      @body body: Appointment;
    }
  | {
      @statusCode statusCode: 409;
      @body body: SlotUnavailableError;
    };

/**
 * List booked appointments, including those that have already started.
 *
 * When `upcoming` is true, only appointments whose `startsAt` is strictly
 * later than the server's current time are returned; when it is omitted or
 * false, all appointments are returned.
 *
 * Used by the owner's appointments pages and by the guest confirmation screen
 * to recover the created appointment from the URL triplet after a reload.
 */
@route("/appointments")
@get
op listAppointments(@query upcoming?: boolean): Appointment[];
