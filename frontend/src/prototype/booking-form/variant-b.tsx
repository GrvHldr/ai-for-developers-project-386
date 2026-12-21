// PROTOTYPE (ticket #17): variant B — «Сводка сбоку, live-валидация».
// Wide two-column layout: sticky summary on the left with per-item change
// links, form on the right. Validation runs on blur and on submit.
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  PICKED_DAY,
  PICKED_SLOT,
  PICKED_TYPE,
  createBooking,
  formatDay,
  formatSlotEnd,
  formatSlotTime,
} from "./mock-data";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function nameError(value: string): string | undefined {
  return value.trim().length < 2 ? "Введите имя (минимум 2 символа)." : undefined;
}

function emailError(value: string): string | undefined {
  return EMAIL_PATTERN.test(value) ? undefined : "Введите email в формате name@example.com.";
}

function SummaryPanel() {
  return (
    <Card>
      <CardHeader>
        <CardDescription>Ваша запись</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-sm">
        <div className="space-y-1">
          <p className="font-medium">
            {PICKED_TYPE.name} · {PICKED_TYPE.durationMinutes} мин
          </p>
          <p className="text-muted-foreground">{PICKED_TYPE.description}</p>
          <button
            type="button"
            className="text-xs text-muted-foreground underline underline-offset-2"
            title="/types"
          >
            изменить тип
          </button>
        </div>
        <div className="space-y-1">
          <p className="font-medium">{formatDay(PICKED_DAY)}</p>
          <p>
            {formatSlotTime(PICKED_SLOT.startsAt)}–
            {formatSlotEnd(PICKED_SLOT.startsAt, PICKED_SLOT.durationMinutes)}
          </p>
          <button
            type="button"
            className="text-xs text-muted-foreground underline underline-offset-2"
            title={`/dates?appointmentTypeId=${PICKED_TYPE.id}&date=…`}
          >
            изменить день и время
          </button>
        </div>
      </CardContent>
    </Card>
  );
}

export function VariantB() {
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean }>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  const nameMsg = nameError(guestName);
  const emailMsg = emailError(guestEmail);
  const showNameError = (touched.name || submitAttempted) && nameMsg !== undefined;
  const showEmailError = (touched.email || submitAttempted) && emailMsg !== undefined;

  function submit() {
    setSubmitAttempted(true);
    if (nameMsg !== undefined || emailMsg !== undefined || submitting) return;
    setSubmitting(true);
    createBooking({ guestName, guestEmail }).then(() => {
      setSubmitting(false);
      setDone(true);
    });
  }

  if (done) {
    return (
      <section className="mx-auto max-w-md space-y-4">
        <Card>
          <CardHeader>
            <CardTitle>Вы записаны</CardTitle>
            <CardDescription>
              Состав экрана подтверждения не финальный — решается в тикете #21.
            </CardDescription>
          </CardHeader>
        </Card>
        <p className="text-xs text-muted-foreground">Валидация: по размыванию и отправке.</p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Данные гостя</h1>
      <div className="grid gap-8 md:grid-cols-[280px_minmax(0,1fr)]">
        <div className="md:sticky md:top-6 md:self-start">
          <SummaryPanel />
        </div>
        <Card className="max-w-lg">
          <CardContent className="space-y-4 pt-6">
            <div className="space-y-2">
              <Label htmlFor="b-name">Имя</Label>
              <Input
                id="b-name"
                value={guestName}
                aria-invalid={showNameError}
                onChange={(event) => setGuestName(event.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
              />
              {showNameError && <p className="text-sm text-destructive">{nameMsg}</p>}
            </div>
            <div className="space-y-2">
              <Label htmlFor="b-email">Email</Label>
              <Input
                id="b-email"
                type="email"
                value={guestEmail}
                aria-invalid={showEmailError}
                onChange={(event) => setGuestEmail(event.target.value)}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
              />
              {showEmailError && <p className="text-sm text-destructive">{emailMsg}</p>}
            </div>
            <Button className="w-full" disabled={submitting} onClick={submit}>
              {submitting ? "Записываем…" : "Записаться"}
            </Button>
          </CardContent>
        </Card>
      </div>
      <p className="text-xs text-muted-foreground">
        Валидация: по размыванию поля и по отправке — ошибки видны сразу после ухода с поля. Сводка
        «прилипает» слева при прокрутке. Ссылки «изменить» вне прототипа (маршруты — #15, параметры
        — #18).
      </p>
    </section>
  );
}
