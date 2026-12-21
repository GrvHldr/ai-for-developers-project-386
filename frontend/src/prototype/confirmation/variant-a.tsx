// PROTOTYPE (ticket #21): variant A — «Реквизитник» (жанр).
// What/When/Who grid adapted honestly: no «письмо отправлено» — the guest
// is told to keep the details; «Записаться ещё» closes the loop.
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  CREATED_APPOINTMENT,
  TYPE_NAME,
  formatDay,
  formatEnd,
  formatTime,
  timezoneLabel,
} from "./mock-data";

function Row({ label, children }: { label: string; children: string }) {
  return (
    <div className="space-y-0.5">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="text-sm">{children}</p>
    </div>
  );
}

export function VariantA() {
  const meeting = CREATED_APPOINTMENT;
  return (
    <section className="mx-auto max-w-md space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>Вы записаны</CardTitle>
          <CardDescription>Встреча создана</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4">
          <Row label="Что">{`${TYPE_NAME} · ${meeting.durationMinutes} мин`}</Row>
          <Row label="Когда">
            {`${formatDay(new Date(meeting.startsAt))} · ${formatTime(meeting.startsAt)} – ${formatEnd(meeting.startsAt, meeting.durationMinutes)} · ${timezoneLabel()}`}
          </Row>
          <Row label="Кто">{`${meeting.guestName} · ${meeting.guestEmail}`}</Row>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="space-y-2 pt-6 text-sm text-muted-foreground">
          <p>Сохраните детали: подтверждения по почте не приходит.</p>
          <p className="text-foreground">
            Что дальше: можете записаться ещё на другой тип встречи.
          </p>
        </CardContent>
      </Card>
      <Button className="w-full" title="/types">
        Записаться ещё
      </Button>
      <p className="text-xs text-muted-foreground">
        URL после записи: отдельный маршрут с триплетом параметров, обновление показывает тот же
        экран.
      </p>
    </section>
  );
}
