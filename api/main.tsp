import "@typespec/http";
import "@typespec/openapi";

using TypeSpec.Http;
using TypeSpec.OpenAPI;

/**
 * Call Booking Calendar API.
 *
 * A minimal booking service: the calendar owner publishes meeting types,
 * guests reserve free time slots without registration.
 */
@service(#{
  title: "Call Booking Calendar API",
})
@server("http://localhost:8080", "Local development server.")
namespace CallBookingCalendar;

/**
 * A kind of call that guests can book, defined by the calendar owner.
 */
model MeetingType {
  /** Unique identifier assigned by the server. */
  id: string;

  /** Short human-readable name, for example "Intro call". */
  name: string;

  /** Free-form description shown to guests. */
  description: string;

  /** Duration of meetings of this type, in minutes. */
  durationMinutes: int32;
}

/**
 * Payload for creating a new meeting type (owner only).
 */
model MeetingTypeInput {
  name: string;
  description: string;
  durationMinutes: int32;
}

/**
 * A bookable time interval generated from a meeting type.
 */
model Slot {
  /** Unique identifier of the slot. */
  id: string;

  /** Identifier of the meeting type the slot is derived from. */
  meetingTypeId: string;

  /** Slot start time. */
  startsAt: utcDateTime;

  /** Slot duration in minutes, equal to the meeting type duration. */
  durationMinutes: int32;
}

/**
 * A booked call created when a guest reserves a slot.
 */
model Event {
  /** Unique identifier assigned by the server. */
  id: string;

  /** Identifier of the booked meeting type. */
  meetingTypeId: string;

  /** When the booking was created. */
  createdAt: utcDateTime;

  /** When the call starts. */
  startsAt: utcDateTime;

  /** Duration in minutes, inherited from the meeting type. */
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

/** Liveness probe used by smoke tests. */
@route("/healthz")
@get
op healthz(): HealthStatus;

/** List all meeting types available for booking. */
@route("/meeting-types")
@get
op listMeetingTypes(): MeetingType[];

/** Create a new meeting type. Owner-only operation. */
@route("/meeting-types")
@post
op createMeetingType(@body input: MeetingTypeInput): MeetingType;

/**
 * List free slots for a given date.
 * Slots are derived from the meeting type duration and the owner's
 * working hours. Only dates inside the booking window have slots.
 */
@route("/dates/{date}/slots")
@get
op listSlots(@path date: plainDate, @query meetingTypeId: string): Slot[];

/** Reserve a free slot on behalf of a guest. */
@route("/bookings")
@post
op createBooking(@body input: BookingInput): Event;

/** List upcoming booked events. Owner-only operation. */
@route("/events")
@get
op listEvents(): Event[];
