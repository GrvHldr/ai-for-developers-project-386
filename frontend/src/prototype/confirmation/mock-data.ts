// PROTOTYPE (ticket #21): throwaway mocks for the confirmation-screen
// prototype. A fixed "just created" Appointment stands in for the
// POST /bookings response; nothing here is production code.

export interface Appointment {
  id: string;
  appointmentTypeId: string;
  createdAt: string;
  startsAt: string;
  durationMinutes: number;
  guestName: string;
  guestEmail: string;
}

export const CREATED_APPOINTMENT: Appointment = {
  id: "appointment-proto-1",
  appointmentTypeId: "type-consult",
  createdAt: new Date().toISOString(),
  startsAt: new Date(
    new Date().getFullYear(),
    new Date().getMonth(),
    new Date().getDate() + 2,
    14,
    0,
  ).toISOString(),
  durationMinutes: 30,
  guestName: "Анна Петрова",
  guestEmail: "anna@example.com",
};

export const TYPE_NAME = "Консультация";

export function formatDay(date: Date): string {
  return date.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatEnd(iso: string, durationMinutes: number): string {
  const end = new Date(new Date(iso).getTime() + durationMinutes * 60000);
  return end.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

/** Guest browser timezone, per the domain invariant. */
export function timezoneLabel(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const short = new Intl.DateTimeFormat("ru-RU", { timeZoneName: "shortOffset" })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  return `${zone} · ${short}`;
}
