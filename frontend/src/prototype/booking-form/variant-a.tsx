// PROTOTYPE (ticket #17): variant A — «Одна колонка, сводка сверху».
// Narrow centered column: summary card on top, form below. Validation
// runs on submit only — errors appear after the first attempt.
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

function SummaryCard() {
  return (
    <Card>
      <CardHeader>
        <CardDescription>Вы записываетесь на</CardDescription>
        <CardTitle className="text-lg">
          {PICKED_TYPE.name} · {PICKED_TYPE.durationMinutes} мин
        </CardTitle>
        <CardDescription>
          {formatDay(PICKED_DAY)} · {formatSlotTime(PICKED_SLOT.startsAt)}–
          {formatSlotEnd(PICKED_SLOT.startsAt, PICKED_SLOT.durationMinutes)}
        </CardDescription>
      </CardHeader>
    </Card>
  );
}

export function VariantA() {
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);

  function submit() {
    const next: typeof errors = {};
    if (guestName.trim().length < 2) {
      next.name = "Введите имя (минимум 2 символа).";
    }
    if (!EMAIL_PATTERN.test(guestEmail)) {
      next.email = "Введите email в формате name@example.com.";
    }
    setErrors(next);
    if (Object.keys(next).length > 0 || submitting) return;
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
        <p className="text-xs text-muted-foreground">Валидация: только по отправке.</p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Данные гостя</h1>
      <SummaryCard />
      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label htmlFor="a-name">Имя</Label>
            <Input
              id="a-name"
              value={guestName}
              aria-invalid={errors.name !== undefined}
              onChange={(event) => setGuestName(event.target.value)}
            />
            {errors.name && <p className="text-sm text-destructive">{errors.name}</p>}
          </div>
          <div className="space-y-2">
            <Label htmlFor="a-email">Email</Label>
            <Input
              id="a-email"
              type="email"
              value={guestEmail}
              aria-invalid={errors.email !== undefined}
              onChange={(event) => setGuestEmail(event.target.value)}
            />
            {errors.email && <p className="text-sm text-destructive">{errors.email}</p>}
          </div>
          <Button className="w-full" disabled={submitting} onClick={submit}>
            {submitting ? "Записываем…" : "Записаться"}
          </Button>
        </CardContent>
      </Card>
      <p className="text-xs text-muted-foreground">
        Валидация: только по отправке — ошибки видны после первой попытки. Ссылки «изменить» вне
        прототипа (маршруты — решение #15, параметры — #18).
      </p>
    </section>
  );
}
