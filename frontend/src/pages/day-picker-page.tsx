import { useEffect, useMemo, useState } from "react";
import { ru } from "react-day-picker/locale";
import { Link, Navigate, useSearchParams } from "react-router-dom";

import { listAppointmentTypes, listAvailableDates, listSlots } from "@/api/gen";
import type { AppointmentType, Slot } from "@/api/gen";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  addDays,
  formatDay,
  formatSlotEnd,
  formatSlotTime,
  fromUrlDate,
  isWithinWindow,
  timezoneLabel,
  toUrlDate,
} from "@/lib/booking-dates";
import { useBookingWindow } from "@/lib/use-booking-window";

// Day screen: the guest picks a day within the 14-day booking window and
// sees the full tiling of the working day with slot statuses.
export function DayPickerPage() {
  const [searchParams] = useSearchParams();
  const appointmentTypeId = searchParams.get("appointmentTypeId");

  if (!appointmentTypeId) {
    return <Navigate to="/types" replace />;
  }

  return <DayScreen key={appointmentTypeId} appointmentTypeId={appointmentTypeId} />;
}

function DayScreen({ appointmentTypeId }: { appointmentTypeId: string }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const dateWindow = useBookingWindow();

  const [appointmentType, setAppointmentType] = useState<AppointmentType | null>(null);
  const [typeLoading, setTypeLoading] = useState(true);
  const [typeError, setTypeError] = useState<string | null>(null);
  const [typeMissing, setTypeMissing] = useState(false);

  const [availability, setAvailability] = useState<{
    dates: Set<string>;
    error: string | null;
  } | null>(null);

  const [slotsState, setSlotsState] = useState<{
    dateKey: string;
    slots: Slot[];
    error: string | null;
  } | null>(null);

  const windowStartKey = toUrlDate(dateWindow.start);
  const windowEndKey = toUrlDate(dateWindow.end);

  useEffect(() => {
    let cancelled = false;
    listAppointmentTypes().then(({ data, error }) => {
      if (cancelled) {
        return;
      }
      if (error) {
        setTypeError("Не удалось загрузить тип встречи");
        setTypeLoading(false);
        return;
      }
      const found = (data ?? []).find((type) => type.id === appointmentTypeId) ?? null;
      if (!found) {
        setTypeMissing(true);
      }
      setAppointmentType(found);
      setTypeLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [appointmentTypeId]);

  useEffect(() => {
    if (!appointmentType) {
      return;
    }
    let cancelled = false;
    listAvailableDates({
      query: {
        from: windowStartKey,
        to: windowEndKey,
        appointmentTypeId: appointmentType.id,
      },
    }).then(({ data, error }) => {
      if (cancelled) {
        return;
      }
      if (error) {
        setAvailability({
          dates: new Set(),
          error: "Не удалось загрузить доступные дни",
        });
        return;
      }
      setAvailability({ dates: new Set(data ?? []), error: null });
    });
    return () => {
      cancelled = true;
    };
  }, [appointmentType, windowStartKey, windowEndKey]);

  const availableDays = useMemo(() => {
    if (!availability || availability.error) {
      return [];
    }
    const days: Date[] = [];
    for (
      let day = dateWindow.start;
      day.getTime() <= dateWindow.end.getTime();
      day = addDays(day, 1)
    ) {
      if (availability.dates.has(toUrlDate(day))) {
        days.push(day);
      }
    }
    return days;
  }, [availability, dateWindow]);

  const availabilityReady = availability !== null && availability.error === null;
  const availabilityError = availability?.error ?? null;
  const emptyWindow = availabilityReady && availableDays.length === 0;

  const urlDate = fromUrlDate(searchParams.get("date"));
  const validUrlDate = urlDate && isWithinWindow(urlDate, dateWindow) ? urlDate : undefined;

  const defaultDate =
    availableDays.length > 0
      ? availableDays.some((day) => day.getTime() === dateWindow.start.getTime())
        ? dateWindow.start
        : availableDays[0]
      : undefined;
  const effectiveDate = availabilityReady ? (validUrlDate ?? defaultDate) : undefined;
  const fetchDateKey = effectiveDate ? toUrlDate(effectiveDate) : null;

  useEffect(() => {
    if (!fetchDateKey) {
      return;
    }
    let cancelled = false;
    listSlots({ path: { date: fetchDateKey }, query: { appointmentTypeId } }).then(
      ({ data, error }) => {
        if (cancelled) {
          return;
        }
        setSlotsState({
          dateKey: fetchDateKey,
          slots: error ? [] : (data ?? []),
          error: error ? "Не удалось загрузить слоты" : null,
        });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [appointmentTypeId, fetchDateKey]);

  const slotsReady = fetchDateKey !== null && slotsState?.dateKey === fetchDateKey;
  const slotsLoading = fetchDateKey !== null && !slotsReady;
  const slots = slotsReady ? slotsState.slots : [];
  const slotsError = slotsReady ? slotsState.error : null;

  const selectedSlotId = searchParams.get("slotId");
  const selectedSlot =
    selectedSlotId === null
      ? undefined
      : slots.find((slot) => slot.id === selectedSlotId && slot.status === "free");

  function pickDate(day: Date | undefined) {
    if (!day || !availability || availability.error) {
      return;
    }
    const dayKey = toUrlDate(day);
    if (!availability.dates.has(dayKey)) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set("appointmentTypeId", appointmentTypeId);
    next.set("date", dayKey);
    next.delete("slotId");
    setSearchParams(next, { replace: true });
  }

  function pickSlot(slot: Slot) {
    if (slot.status !== "free" || !effectiveDate) {
      return;
    }
    const next = new URLSearchParams(searchParams);
    next.set("appointmentTypeId", appointmentTypeId);
    next.set("date", toUrlDate(effectiveDate));
    next.set("slotId", slot.id);
    setSearchParams(next, { replace: true });
  }

  const bookSearch =
    selectedSlot && effectiveDate
      ? new URLSearchParams({
          appointmentTypeId,
          date: toUrlDate(effectiveDate),
          slotId: selectedSlot.id,
        }).toString()
      : null;

  return (
    <section className="space-y-4">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Выберите день и время</h1>
        {appointmentType && (
          <p className="text-sm text-muted-foreground">
            {appointmentType.name} · {appointmentType.durationMinutes} мин · окно записи — 14 дней
          </p>
        )}
      </div>

      {typeLoading && <p className="text-sm text-muted-foreground">Загрузка…</p>}

      {typeError && (
        <Card>
          <CardHeader>
            <CardTitle>{typeError}</CardTitle>
            <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
          </CardHeader>
        </Card>
      )}

      {typeMissing && <Navigate to="/types" replace />}

      {appointmentType && !availability && (
        <p className="text-sm text-muted-foreground">Загрузка…</p>
      )}

      {appointmentType && availabilityError && (
        <Card>
          <CardHeader>
            <CardTitle>{availabilityError}</CardTitle>
            <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
          </CardHeader>
        </Card>
      )}

      {appointmentType && emptyWindow && (
        <Card>
          <CardHeader>
            <CardTitle>В ближайшие две недели свободных дней нет</CardTitle>
          </CardHeader>
        </Card>
      )}

      {appointmentType && availabilityReady && !emptyWindow && (
        <div className="grid gap-6 md:grid-cols-2">
          <Calendar
            mode="single"
            locale={ru}
            required
            selected={effectiveDate}
            onSelect={pickDate}
            disabled={[
              { before: dateWindow.start },
              { after: dateWindow.end },
              (day) =>
                isWithinWindow(day, dateWindow) &&
                !(availability?.dates.has(toUrlDate(day)) ?? false),
            ]}
            startMonth={dateWindow.start}
            endMonth={dateWindow.end}
          />

          <div className="space-y-2">
            <p className="text-sm font-medium">Статус слотов</p>
            {slotsLoading ? (
              <p className="text-sm text-muted-foreground">Загрузка…</p>
            ) : (
              <p className="text-sm text-muted-foreground">
                {effectiveDate ? formatDay(effectiveDate) : "Выберите день"}
              </p>
            )}
            <p className="text-xs text-muted-foreground">Таймзона: {timezoneLabel()}</p>

            {slotsError && (
              <Card>
                <CardHeader>
                  <CardTitle>{slotsError}</CardTitle>
                  <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
                </CardHeader>
              </Card>
            )}

            {!slotsLoading && !slotsError && effectiveDate && slots.length === 0 && (
              <p className="text-sm text-muted-foreground">Выберите другой день.</p>
            )}

            {!slotsLoading && !slotsError && (
              <div className="flex max-h-96 flex-col gap-2 overflow-auto pr-1">
                {slots.map((slot) => {
                  const isFree = slot.status === "free";
                  const isSelected = selectedSlot?.id === slot.id;
                  return (
                    <Button
                      key={slot.id}
                      variant={isSelected ? "default" : "outline"}
                      className="justify-between"
                      disabled={!isFree}
                      aria-pressed={isSelected}
                      onClick={() => pickSlot(slot)}
                    >
                      <span>
                        {formatSlotTime(slot.startsAt)} –{" "}
                        {formatSlotEnd(slot.startsAt, slot.durationMinutes)}
                      </span>
                      <span className={isFree ? "text-xs" : "text-xs line-through opacity-60"}>
                        {isFree ? "Свободен" : "Занят"}
                      </span>
                    </Button>
                  );
                })}
              </div>
            )}

            {bookSearch && (
              <Button asChild className="w-full">
                <Link to={`/book?${bookSearch}`}>Продолжить</Link>
              </Button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
