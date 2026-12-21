// PROTOTYPE (ticket #21): variant B — «Чек».
// Receipt-style narrow column: service / when / who rows, big interval,
// «Записаться ещё» as the next step. Email shown as an attribute — nothing
// is claimed about letters.
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  CREATED_APPOINTMENT,
  TYPE_NAME,
  formatDay,
  formatEnd,
  formatTime,
  timezoneLabel,
} from "./mock-data";

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed pb-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-sm text-right">{value}</span>
    </div>
  );
}

export function VariantB() {
  const meeting = CREATED_APPOINTMENT;
  return (
    <section className="mx-auto max-w-sm space-y-4">
      <p className="text-center text-sm uppercase tracking-wide text-muted-foreground">
        Запись подтверждена
      </p>
      <Card>
        <CardContent className="space-y-3 pt-6">
          <p className="text-center text-2xl font-semibold tabular-nums">
            {formatTime(meeting.startsAt)} – {formatEnd(meeting.startsAt, meeting.durationMinutes)}
          </p>
          <p className="text-center text-sm text-muted-foreground">
            {formatDay(new Date(meeting.startsAt))} · {timezoneLabel()}
          </p>
          <div className="space-y-2 pt-2">
            <Line label="Встреча" value={`${TYPE_NAME} · ${meeting.durationMinutes} мин`} />
            <Line label="Гость" value={meeting.guestName} />
            <Line label="Email" value={meeting.guestEmail} />
          </div>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        Что дальше: можете записаться ещё.
      </p>
      <Button className="w-full" title="/types">
        Записаться ещё
      </Button>
      <p className="text-xs text-muted-foreground">
        URL после записи: отдельный маршрут с триплетом параметров, обновление показывает тот же
        экран. Email — атрибут Встречи, без обещаний письма.
      </p>
    </section>
  );
}
