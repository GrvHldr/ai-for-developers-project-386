// PROTOTYPE (ticket #17): throwaway in-memory mocks for the booking-form
// prototype. The selection (type · day · slot) is fixed so every variant
// lands directly on the /book step in its filled state — the way the guest
// actually reaches it after #15/#18. Nothing here is production code.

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

/** The fixed selection every variant starts from. */
export const PICKED_TYPE: AppointmentType = APPOINTMENT_TYPES[1]; // Консультация · 30 мин

export const PICKED_DAY: Date = addDays(startOfToday(), 2);

/** Slots tile the owner's working day 10:00–18:00 back to back. */
export function daySlots(type: AppointmentType): Slot[] {
  const slots: Slot[] = [];
  const startMinutes = 10 * 60;
  const endMinutes = 18 * 60;
  for (
    let minutes = startMinutes, index = 0;
    minutes + type.durationMinutes <= endMinutes;
    minutes += type.durationMinutes, index++
  ) {
    if ((2 + index) % 4 === 3) continue;
    const startsAt = new Date(
      PICKED_DAY.getFullYear(),
      PICKED_DAY.getMonth(),
      PICKED_DAY.getDate(),
      Math.floor(minutes / 60),
      minutes % 60,
    );
    slots.push({
      id: `slot-${type.id}-${index}`,
      appointmentTypeId: type.id,
      startsAt: startsAt.toISOString(),
      durationMinutes: type.durationMinutes,
    });
  }
  return slots;
}

export const PICKED_SLOT: Slot = daySlots(PICKED_TYPE)[2];

/** Mock of POST /bookings. Always succeeds — conflict UX is ticket #19. */
export async function createBooking(input: {
  guestName: string;
  guestEmail: string;
}): Promise<Appointment> {
  await new Promise((resolve) => setTimeout(resolve, 700));
  return {
    id: "appointment-proto-1",
    guestName: input.guestName,
    guestEmail: input.guestEmail,
  };
}

export function formatDay(date: Date): string {
  return date.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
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
