import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";

import { createBooking, listAppointmentTypes, listSlots } from "@/api/gen";
import type { AppointmentType, Slot } from "@/api/gen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  bookingWindow,
  formatDay,
  formatSlotEnd,
  formatSlotTime,
  fromUrlDate,
  isWithinWindow,
} from "@/lib/booking-dates";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function nameError(value: string): string | undefined {
  return value.trim().length < 2 ? "Введите имя (минимум 2 символа)." : undefined;
}

function emailError(value: string): string | undefined {
  return EMAIL_PATTERN.test(value.trim()) ? undefined : "Введите email в формате name@example.com.";
}

/** Extracts the canonical startsAt part from a derived slot id, if present. */
function slotStartsAtFromId(slotId: string): string | undefined {
  const slash = slotId.indexOf("/");
  if (slash === -1) {
    return undefined;
  }
  const raw = slotId.slice(slash + 1);
  return Number.isNaN(new Date(raw).getTime()) ? undefined : raw;
}

// Booking form: the guest confirms the chosen type, day and slot, enters
// name and email, and creates an appointment.
export function BookingPage() {
  const [searchParams] = useSearchParams();
  const appointmentTypeId = searchParams.get("appointmentTypeId");
  const dateParam = searchParams.get("date");
  const slotId = searchParams.get("slotId");
  const date = fromUrlDate(dateParam);
  const dateWindow = useMemo(() => bookingWindow(), []);

  if (!appointmentTypeId) {
    return <Navigate to="/types" replace />;
  }

  if (!dateParam || !date || !isWithinWindow(date, dateWindow) || !slotId) {
    const params = new URLSearchParams({ appointmentTypeId });
    return <Navigate to={`/dates?${params.toString()}`} replace />;
  }

  return (
    <BookingScreen
      key={`${appointmentTypeId}|${dateParam}|${slotId}`}
      appointmentTypeId={appointmentTypeId}
      date={date}
      dateParam={dateParam}
      slotId={slotId}
    />
  );
}

interface BookingScreenProps {
  appointmentTypeId: string;
  date: Date;
  dateParam: string;
  slotId: string;
}

function BookingScreen({ appointmentTypeId, date, dateParam, slotId }: BookingScreenProps) {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [typeMissing, setTypeMissing] = useState(false);
  const [appointmentType, setAppointmentType] = useState<AppointmentType | null>(null);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [touched, setTouched] = useState<{ name?: boolean; email?: boolean }>({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      listAppointmentTypes(),
      listSlots({ path: { date: dateParam }, query: { appointmentTypeId } }),
    ])
      .then(([typesResult, slotsResult]) => {
        if (cancelled) {
          return;
        }
        if (typesResult.error) {
          setLoadError("Не удалось загрузить данные записи");
          setLoading(false);
          return;
        }
        const foundType =
          (typesResult.data ?? []).find((type) => type.id === appointmentTypeId) ?? null;
        if (!foundType) {
          setTypeMissing(true);
          setLoading(false);
          return;
        }
        setAppointmentType(foundType);
        if (slotsResult.error) {
          setLoadError("Не удалось загрузить слоты");
          setLoading(false);
          return;
        }
        const foundSlot = (slotsResult.data ?? []).find((item) => item.id === slotId) ?? null;
        setSlot(foundSlot);
        if (!foundSlot || foundSlot.status !== "free") {
          setUnavailable(true);
        }
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError("Не удалось загрузить данные записи");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [appointmentTypeId, dateParam, slotId]);

  if (typeMissing) {
    return <Navigate to="/types" replace />;
  }

  if (loading) {
    return <p className="text-sm text-muted-foreground">Загрузка…</p>;
  }

  if (loadError || !appointmentType) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>{loadError ?? "Не удалось загрузить данные записи"}</CardTitle>
          <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  const datesParams = new URLSearchParams({ appointmentTypeId, date: dateParam });
  const datesPath = `/dates?${datesParams.toString()}`;
  const summaryStartsAt = slot?.startsAt ?? slotStartsAtFromId(slotId);

  const nameMsg = nameError(guestName);
  const emailMsg = emailError(guestEmail);
  const showNameError = !unavailable && (touched.name || submitAttempted) && nameMsg !== undefined;
  const showEmailError =
    !unavailable && (touched.email || submitAttempted) && emailMsg !== undefined;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (unavailable || submitting) {
      return;
    }
    setSubmitAttempted(true);
    if (nameMsg !== undefined || emailMsg !== undefined) {
      return;
    }
    setSubmitError(null);
    setSubmitting(true);
    try {
      const { data, error } = await createBooking({
        body: {
          slotId,
          guestName: guestName.trim(),
          guestEmail: guestEmail.trim(),
        },
      });
      if (error) {
        if ((error as { code?: string }).code === "slotUnavailable") {
          setUnavailable(true);
          setGuestName("");
          setGuestEmail("");
          setTouched({});
          setSubmitAttempted(false);
        } else {
          setSubmitError("Не удалось записаться. Попробуйте ещё раз.");
        }
        return;
      }
      if (!data) {
        setSubmitError("Не удалось записаться. Попробуйте ещё раз.");
        return;
      }
      const confirmationParams = new URLSearchParams({
        appointmentTypeId,
        date: dateParam,
        slotId,
      });
      navigate(`/confirmation?${confirmationParams.toString()}`, {
        state: { appointment: data },
      });
    } catch {
      setSubmitError("Не удалось записаться. Попробуйте ещё раз.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-semibold tracking-tight">Данные гостя</h1>
      <div className="grid gap-8 md:grid-cols-[280px_minmax(0,1fr)]">
        <div className="md:sticky md:top-6 md:self-start">
          <Card>
            <CardHeader>
              <CardDescription>Ваша запись</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-sm">
              <div className="space-y-1">
                <p className="font-medium">
                  {appointmentType.name} · {appointmentType.durationMinutes} мин
                </p>
                <p className="text-muted-foreground">{appointmentType.description}</p>
                <Link
                  to="/types"
                  className="text-xs text-muted-foreground underline underline-offset-2"
                >
                  изменить тип
                </Link>
              </div>
              <div className="space-y-1">
                <p className="font-medium">{formatDay(date)}</p>
                {summaryStartsAt && (
                  <p>
                    {formatSlotTime(summaryStartsAt)}–
                    {formatSlotEnd(summaryStartsAt, appointmentType.durationMinutes)}
                  </p>
                )}
                <Link
                  to={datesPath}
                  className="text-xs text-muted-foreground underline underline-offset-2"
                >
                  изменить день и время
                </Link>
              </div>
              {unavailable && (
                <p className="text-sm text-destructive">выбранное время больше недоступно</p>
              )}
            </CardContent>
          </Card>
        </div>

        <Card className="max-w-lg">
          <CardContent className="space-y-4 pt-6">
            <form noValidate className="space-y-4" onSubmit={handleSubmit}>
              <div className="space-y-2">
                <Label htmlFor="guest-name">Имя</Label>
                <Input
                  id="guest-name"
                  value={guestName}
                  disabled={unavailable}
                  aria-invalid={showNameError}
                  onChange={(event) => setGuestName(event.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                  placeholder="Как к вам обращаться"
                />
                {showNameError && <p className="text-sm text-destructive">{nameMsg}</p>}
              </div>
              <div className="space-y-2">
                <Label htmlFor="guest-email">Email</Label>
                <Input
                  id="guest-email"
                  type="email"
                  value={guestEmail}
                  disabled={unavailable}
                  aria-invalid={showEmailError}
                  onChange={(event) => setGuestEmail(event.target.value)}
                  onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                  placeholder="you@example.com"
                />
                {showEmailError && <p className="text-sm text-destructive">{emailMsg}</p>}
              </div>
              {submitError && <p className="text-sm text-destructive">{submitError}</p>}
              {unavailable ? (
                <Button asChild className="w-full">
                  <Link to={datesPath}>Выбрать другой слот</Link>
                </Button>
              ) : (
                <Button type="submit" className="w-full" disabled={submitting}>
                  {submitting ? "Записываем…" : "Записаться"}
                </Button>
              )}
            </form>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
