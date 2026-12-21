// PROTOTYPE (ticket #20): variant A — «Две колонки, день по умолчанию — сегодня».
// Genre analogue (Calendly/Cal.com month view): calendar left, slots of the
// selected day right. Defaults to today when it has slots, else the first
// available day of the window. Date and slotId live in the URL (#18).
import { useEffect, useState } from "react";
import { ru } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  availableDays,
  bookingWindow,
  findSlot,
  formatDay,
  formatSlotTime,
  fromUrlDate,
  sameDay,
  slotsFor,
  timezoneLabel,
  toUrlDate,
} from "./mock-data";

export function VariantA({
  params,
  setParams,
}: {
  params: URLSearchParams;
  setParams: (next: Record<string, string>) => void;
}) {
  const window = bookingWindow();
  const urlDate = fromUrlDate(params.get("date"));
  const [date, setDate] = useState<Date | undefined>(() => {
    if (urlDate && urlDate >= window.start && urlDate <= window.end) return urlDate;
    const today = window.start;
    // Default day: today when it has slots, else the first available day.
    return availableDays().find((day) => sameDay(day, today)) ?? availableDays()[0];
  });
  const slot = findSlot(params.get("slotId"));
  const slots = date ? slotsFor(date) : [];
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setLoaded(true), 400);
    return () => clearTimeout(timer);
  }, [date]);

  function pickDate(day: Date | undefined) {
    if (!day) return; // повторный клик не снимает выбор (реакция на ловушку #14)
    setDate(day);
    setParams({ date: toUrlDate(day) }); // slotId сбрасывается при смене дня (#18 Q10)
  }

  function pickSlot(slotId: string) {
    if (date) setParams({ date: toUrlDate(date), slotId });
  }

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Выберите день и время</h1>
        <p className="text-sm text-muted-foreground">
          Консультация · 30 мин · окно записи — 14 дней
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Calendar
          mode="single"
          locale={ru}
          required
          selected={date}
          onSelect={pickDate}
          disabled={[
            { before: window.start },
            { after: window.end },
            (day: Date) => day >= window.start && day <= window.end && slotsFor(day).length === 0,
          ]}
          startMonth={window.start}
          endMonth={window.end}
        />
        <div className="space-y-2">
          <p className="text-sm font-medium">{date ? formatDay(date) : "Выберите день"}</p>
          <p className="text-xs text-muted-foreground">Таймзона: {timezoneLabel()}</p>
          {!loaded && <p className="text-sm text-muted-foreground">Загрузка…</p>}
          {loaded && date && slots.length === 0 && (
            <p className="text-sm text-muted-foreground">
              На этот день нет свободных слотов — выберите другой.
            </p>
          )}
          <div className="grid max-h-80 grid-cols-3 gap-2 overflow-auto pr-1">
            {loaded &&
              slots.map((item) => (
                <Button
                  key={item.id}
                  variant={slot?.id === item.id ? "default" : "outline"}
                  onClick={() => pickSlot(item.id)}
                >
                  {formatSlotTime(item.startsAt)}
                </Button>
              ))}
          </div>
          {slot && (
            <Button
              className="w-full"
              title={`/book?appointmentTypeId&date=${date && toUrlDate(date)}&slotId=${slot.id}`}
            >
              Продолжить: {formatSlotTime(slot.startsAt)}
            </Button>
          )}
        </div>
      </div>
      <p className="text-xs text-muted-foreground">
        День по умолчанию: сегодня, если у него есть слоты, иначе первый доступный день.
        «Продолжить» ведёт на /book (вне прототипа).
      </p>
    </section>
  );
}
