// PROTOTYPE (ticket #21): variant C — «Минимум».
// The fact and the interval, nothing else: two actions close the loop
// (book again / back to the landing). No details block at all.
import { Button } from "@/components/ui/button";
import {
  CREATED_APPOINTMENT,
  TYPE_NAME,
  formatDay,
  formatEnd,
  formatTime,
  timezoneLabel,
} from "./mock-data";

export function VariantC() {
  const meeting = CREATED_APPOINTMENT;
  return (
    <section className="mx-auto max-w-md space-y-6 py-10 text-center">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold tracking-tight">Вы записаны</h1>
        <p className="text-lg">
          {TYPE_NAME} · {formatDay(new Date(meeting.startsAt))}
        </p>
        <p className="text-lg font-medium tabular-nums">
          {formatTime(meeting.startsAt)} – {formatEnd(meeting.startsAt, meeting.durationMinutes)}
        </p>
        <p className="text-sm text-muted-foreground">{timezoneLabel()}</p>
      </div>
      <div className="mx-auto flex max-w-xs flex-col gap-2">
        <Button title="/types">Записаться ещё</Button>
        <Button variant="outline" title="/">
          На главную
        </Button>
      </div>
      <p className="text-xs text-muted-foreground">
        Детали встречи (имя, email, длительность) на экране не показываются — только факт и время.
        URL после записи: отдельный маршрут с триплетом параметров.
      </p>
    </section>
  );
}
