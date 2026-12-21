// PROTOTYPE (ticket #15): throwaway in-memory mocks for the booking-page
// architecture prototype. The backend can't play the flow end-to-end
// (CreateBooking — 501, slots are not generated), so the prototype runs on
// these mocks shaped after api/main.tsp. Nothing here is production code.

export interface AppointmentType {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
}

export interface Slot {
  id: string;
  appointmentTypeId: string;
  startsAt: string;
  durationMinutes: number;
}

export interface Appointment {
  id: string;
  appointmentTypeId: string;
  createdAt: string;
  startsAt: string;
  durationMinutes: number;
  guestName: string;
  guestEmail: string;
}

export interface BookingInput {
  slotId: string;
  guestName: string;
  guestEmail: string;
}

export const APPOINTMENT_TYPES: AppointmentType[] = [
  {
    id: "type-intro",
    name: "Знакомство",
    description: "Короткий звонок, чтобы познакомиться и понять задачу.",
    durationMinutes: 15,
  },
  {
    id: "type-consult",
    name: "Консультация",
    description: "Разбор вашего вопроса с экспертом.",
    durationMinutes: 30,
  },
  {
    id: "type-review",
    name: "Ревью кода",
    description: "Совместный разбор фрагмента вашего кода.",
    durationMinutes: 60,
  },
];

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

/** The 14-day booking window: today .. today+13. Shifts with time. */
export function bookingWindow(): { start: Date; end: Date } {
  const start = startOfToday();
  return { start, end: addDays(start, 13) };
}

/** Slots tile the owner's working day 10:00–18:00 back to back. */
function generateSlots(day: Date, type: AppointmentType): Slot[] {
  const today = startOfToday();
  const dayIndex = Math.round((day.getTime() - today.getTime()) / 86400000);
  if (dayIndex < 0 || dayIndex > 13) return [];

  // Some days are fully booked so the calendar shows blocked days.
  if (dayIndex === 1 || dayIndex === 6) return [];
  // Late in the window only a couple of slots are left.
  const stopAfter = dayIndex >= 11 ? 2 : Number.POSITIVE_INFINITY;

  const slots: Slot[] = [];
  const startMinutes = 10 * 60;
  const endMinutes = 18 * 60;
  for (
    let minutes = startMinutes, index = 0;
    minutes + type.durationMinutes <= endMinutes;
    minutes += type.durationMinutes, index++
  ) {
    // Deterministic gaps so different days/types look different.
    if ((dayIndex + index) % 4 === 3) continue;
    if (index >= stopAfter) break;
    const startsAt = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      Math.floor(minutes / 60),
      minutes % 60,
    );
    slots.push({
      id: `slot-${dayIndex}-${type.id}-${index}`,
      appointmentTypeId: type.id,
      startsAt: startsAt.toISOString(),
      durationMinutes: type.durationMinutes,
    });
  }
  return slots;
}

export function findType(typeId: string): AppointmentType | undefined {
  return APPOINTMENT_TYPES.find((type) => type.id === typeId);
}

export function dayHasFreeSlots(day: Date, typeId: string): boolean {
  const type = findType(typeId);
  return type !== undefined && generateSlots(day, type).length > 0;
}

/** Mock of GET /dates/{date}/slots?appointmentTypeId=... */
export async function listSlots(date: Date, typeId: string): Promise<Slot[]> {
  await new Promise((resolve) => setTimeout(resolve, 400));
  const type = findType(typeId);
  return type ? generateSlots(date, type) : [];
}

/** Mock of POST /bookings. Always succeeds — conflict UX is ticket #19. */
export async function createBooking(input: BookingInput): Promise<Appointment> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  const [dayIndex, typeId, index] = input.slotId.replace("slot-", "").split("-");
  const type = findType(typeId);
  const day = addDays(startOfToday(), Number(dayIndex));
  const slots = type ? generateSlots(day, type) : [];
  const slot = slots[Number(index)] ?? slots[0];
  return {
    id: "appointment-proto-1",
    appointmentTypeId: type?.id ?? typeId,
    createdAt: new Date().toISOString(),
    startsAt: slot?.startsAt ?? day.toISOString(),
    durationMinutes: type?.durationMinutes ?? 30,
    guestName: input.guestName,
    guestEmail: input.guestEmail,
  };
}

export function formatSlotTime(startsAt: string): string {
  return new Date(startsAt).toLocaleTimeString("ru-RU", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

export function formatSlotEnd(startsAt: string, durationMinutes: number): string {
  const end = new Date(new Date(startsAt).getTime() + durationMinutes * 60000);
  return end.toLocaleTimeString("ru-RU", { hour: "2-digit", minute: "2-digit" });
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}
