import type { Appointment } from "@/api/gen";

export function appointmentFixture(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "appointment-1",
    appointmentTypeId: "type-1",
    appointmentTypeName: "Консультация",
    createdAt: new Date(2026, 11, 21, 10, 0, 0).toISOString(),
    startsAt: new Date(2026, 11, 23, 10, 0, 0).toISOString(),
    durationMinutes: 30,
    guestName: "Иван Петров",
    guestEmail: "ivan@example.com",
    ...overrides,
  };
}
