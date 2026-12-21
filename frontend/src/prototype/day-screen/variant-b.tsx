// PROTOTYPE (ticket #20): variant B — «Колонки соседних дней».
// Argues with the genre: instead of one selected day, the screen shows the
// next available days as columns (Cal.com column view analogue). Calendar
// stays on top; a slot can be picked from any column. No default day.
import { ru } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import {
  bookingWindow,
  findSlot,
  formatDayShort,
  formatSlotEnd,
  formatSlotTime,
  slotsFor,
  timezoneLabel,
  toUrlDate,
  windowDays,
} from "./mock-data";

export function VariantB({
  params,
  setParams,
}: {
  params: URLSearchParams;
  setParams: (next: Record<string, string>) => void;
}) {
  const window = bookingWindow();
  const slot = findSlot(params.get("slotId"));
  // Next available days: up to three columns starting at the first free day.
  const columns = windowDays()
    .filter((day) => slotsFor(day).length > 0)
    .slice(0, 3);

  function pickSlot(day: Date, slotId: string) {
    setParams({ date: toUrlDate(day), slotId });
  }

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Выберите время</h1>
        <p className="text-sm text-muted-foreground">
          Консультация · 30 мин · ближайшие дни со слотами
        </p>
      </div>

      <div className="mx-auto w-fit">
        <Calendar
          mode="single"
          locale={ru}
          disabled={[
            { before: window.start },
            { after: window.end },
            (day: Date) => day >= window.start && day <= window.end && slotsFor(day).length === 0,
          ]}
          startMonth={window.start}
          endMonth={window.end}
        />
      </div>

      <div className="space-y-2">
        <p className="text-xs text-muted-foreground">Таймзона: {timezoneLabel()}</p>
        <div className="grid gap-4 md:grid-cols-3">
          {columns.map((day) => (
            <div key={toUrlDate(day)} className="space-y-2 rounded-md border p-3">
              <p className="text-sm font-medium">{formatDayShort(day)}</p>
              <div className="grid gap-2">
                {slotsFor(day).map((item) => (
                  <Button
                    key={item.id}
                    size="sm"
                    variant={slot?.id === item.id ? "default" : "outline"}
                    onClick={() => pickSlot(day, item.id)}
                  >
                    {formatSlotTime(item.startsAt)}
                  </Button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {slot && (
        <Button className="mx-auto flex" title={`/book?appointmentTypeId&date&slotId=${slot.id}`}>
          Продолжить: {formatSlotTime(slot.startsAt)}–
          {formatSlotEnd(slot.startsAt, slot.durationMinutes)}
        </Button>
      )}
      <p className="text-xs text-muted-foreground">
        Спор с жанром: экран сам показывает ближайшие дни со слотами — без выбора дня по умолчанию;
        календарь — для обзора месяца и навигации.
      </p>
    </section>
  );
}
