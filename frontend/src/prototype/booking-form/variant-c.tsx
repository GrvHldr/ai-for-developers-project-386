// PROTOTYPE (ticket #17): variant C — «Пошаговая форма».
// Progressive disclosure in one column: summary compressed to a chip line,
// fields appear one by one, each validated before the next is revealed.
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

function Chip({ children }: { children: string }) {
  return (
    <span className="inline-flex items-center rounded-full border px-3 py-1 text-sm">
      {children}
    </span>
  );
}

export function VariantC() {
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [step, setStep] = useState<"name" | "email" | "submitting" | "done">("name");
  const [nameError, setNameError] = useState<string | undefined>(undefined);
  const [emailError, setEmailError] = useState<string | undefined>(undefined);

  function confirmName() {
    if (guestName.trim().length < 2) {
      setNameError("Введите имя (минимум 2 символа).");
      return;
    }
    setNameError(undefined);
    setStep("email");
  }

  function confirmEmail() {
    if (!EMAIL_PATTERN.test(guestEmail)) {
      setEmailError("Введите email в формате name@example.com.");
      return;
    }
    setEmailError(undefined);
    setStep("submitting");
    createBooking({ guestName, guestEmail }).then(() => setStep("done"));
  }

  if (step === "done") {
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
        <p className="text-xs text-muted-foreground">
          Валидация: по шагам — поле проверяется перед раскрытием следующего.
        </p>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-md space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Данные гостя</h1>

      <div className="flex flex-wrap gap-2">
        <Chip>{`${PICKED_TYPE.name} · ${PICKED_TYPE.durationMinutes} мин`}</Chip>
        <Chip>{formatDay(PICKED_DAY)}</Chip>
        <Chip>
          {`${formatSlotTime(PICKED_SLOT.startsAt)}–${formatSlotEnd(PICKED_SLOT.startsAt, PICKED_SLOT.durationMinutes)}`}
        </Chip>
      </div>

      <Card>
        <CardContent className="space-y-4 pt-6">
          <div className="space-y-2">
            <Label htmlFor="c-name">Имя</Label>
            <Input
              id="c-name"
              value={guestName}
              aria-invalid={nameError !== undefined}
              onChange={(event) => setGuestName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") confirmName();
              }}
            />
            {nameError && <p className="text-sm text-destructive">{nameError}</p>}
          </div>

          {step !== "name" && (
            <div className="space-y-2">
              <Label htmlFor="c-email">Email</Label>
              <Input
                id="c-email"
                type="email"
                value={guestEmail}
                aria-invalid={emailError !== undefined}
                onChange={(event) => setGuestEmail(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") confirmEmail();
                }}
              />
              {emailError && <p className="text-sm text-destructive">{emailError}</p>}
            </div>
          )}

          {step === "name" && (
            <Button className="w-full" onClick={confirmName}>
              Далее
            </Button>
          )}
          {step === "email" && (
            <Button className="w-full" onClick={confirmEmail}>
              Записаться
            </Button>
          )}
          {step === "submitting" && (
            <Button className="w-full" disabled>
              Записываем…
            </Button>
          )}
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Валидация: по шагам — «Далее» не раскрывает email, пока имя не прошло проверку. Сводка сжата
        в строку чипов. Ссылки изменения выбора вне прототипа (маршруты — #15, параметры — #18).
      </p>
    </section>
  );
}
