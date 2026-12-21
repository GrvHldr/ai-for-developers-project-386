// PROTOTYPE (ticket #20): throwaway in-memory mocks for the day-screen
// prototype. Shaped after api/main.tsp; day availability emulates the
// future listAvailableDates operation fixed by #16. Nothing here is
// production code.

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

/** A tile of the working day: free (bookable) or taken (already booked). */
export interface DayTile extends Slot {
  status: "free" | "taken";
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

/** The type under test — comparing layouts, not type switching. */
export const PICKED_TYPE: AppointmentType = APPOINTMENT_TYPES[1];

export function startOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate());
}

export function addDays(date: Date, days: number): Date {
  const copy = new Date(date);
  copy.setDate(copy.getDate() + days);
  return copy;
}

export function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/** The 14-day booking window: today .. today+13. Shifts with time. */
export function bookingWindow(): { start: Date; end: Date } {
  const start = startOfToday();
  return { start, end: addDays(start, 13) };
}

export function windowDays(): Date[] {
  const { start } = bookingWindow();
  return Array.from({ length: 14 }, (_, index) => addDays(start, index));
}

/** A tile of the working day: free (bookable) or taken (already booked). */
export interface DayTile extends Slot {
  status: "free" | "taken";
}

/** All tiles of the working day 10:00–18:00, each free or taken. */
function dayTiles(day: Date, type: AppointmentType): DayTile[] {
  const today = startOfToday();
  const dayIndex = Math.round((day.getTime() - today.getTime()) / 86400000);
  if (dayIndex < 0 || dayIndex > 13) return [];

  const tiles: DayTile[] = [];
  const startMinutes = 10 * 60;
  const endMinutes = 18 * 60;
  for (
    let minutes = startMinutes, index = 0;
    minutes + type.durationMinutes <= endMinutes;
    minutes += type.durationMinutes, index++
  ) {
    // Deterministic occupancy so different days/types look different.
    let taken = (dayIndex + index) % 4 === 3;
    // Some days are fully booked so the calendar shows blocked days.
    if (dayIndex === 1 || dayIndex === 6) taken = true;
    // Late in the window only a couple of slots are left.
    if (dayIndex >= 11 && index >= 2) taken = true;
    const startsAt = new Date(
      day.getFullYear(),
      day.getMonth(),
      day.getDate(),
      Math.floor(minutes / 60),
      minutes % 60,
    );
    tiles.push({
      id: `slot-${dayIndex}-${type.id}-${index}`,
      appointmentTypeId: type.id,
      startsAt: startsAt.toISOString(),
      durationMinutes: type.durationMinutes,
      status: taken ? "taken" : "free",
    });
  }
  return tiles;
}

export function slotsFor(day: Date): Slot[] {
  return dayTiles(day, PICKED_TYPE).filter((tile) => tile.status === "free");
}

/** All tiles with statuses — for the «Статус слотов» list (#20). */
export function tilesFor(day: Date): DayTile[] {
  return dayTiles(day, PICKED_TYPE);
}

/** Emulates the future listAvailableDates(from, to, typeId) — #16. */
export function availableDays(): Date[] {
  return windowDays().filter((day) => slotsFor(day).length > 0);
}

export function findSlot(slotId: string | null): DayTile | undefined {
  if (!slotId) return undefined;
  for (const day of windowDays()) {
    const slot = tilesFor(day).find((item) => item.id === slotId);
    if (slot) return slot;
  }
  return undefined;
}

// --- URL date helpers (mechanics decided by #18) ---

export function toUrlDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function fromUrlDate(value: string | null): Date | undefined {
  if (!value) return undefined;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return undefined;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (Number.isNaN(date.getTime())) return undefined;
  return date;
}

// --- formatting ---

export function formatDay(date: Date): string {
  return date.toLocaleDateString("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
}

export function formatDayShort(date: Date): string {
  return date.toLocaleDateString("ru-RU", {
    weekday: "short",
    day: "numeric",
    month: "short",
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

/** Guest browser timezone, per the domain invariant. */
export function timezoneLabel(): string {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const short = new Intl.DateTimeFormat("ru-RU", { timeZoneName: "shortOffset" })
    .formatToParts(new Date())
    .find((part) => part.type === "timeZoneName")?.value;
  return `${zone} · ${short}`;
}
