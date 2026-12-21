import { useEffect, useState } from "react";
import { Link, Navigate, useLocation, useSearchParams } from "react-router-dom";

import { listAppointments, listAppointmentTypes } from "@/api/gen";
import type { Appointment, AppointmentType } from "@/api/gen";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  formatDay,
  formatSlotEnd,
  formatSlotTime,
  fromUrlDate,
  slotStartsAtFromId,
  timezoneLabel,
} from "@/lib/booking-dates";

interface ConfirmationLocationState {
  appointment?: Appointment;
}

function isMatchingAppointment(
  value: Appointment | undefined,
  appointmentTypeId: string,
  startsAt: string,
): value is Appointment {
  if (!value || value.appointmentTypeId !== appointmentTypeId) {
    return false;
  }
  const appointmentStart = new Date(value.startsAt).getTime();
  const slotStart = new Date(startsAt).getTime();
  return !Number.isNaN(appointmentStart) && appointmentStart === slotStart;
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-b border-dashed pb-2">
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="text-right text-sm">{value}</span>
    </div>
  );
}

// Confirmation screen: receipt for a created appointment. Restores from the
// URL triplet via the appointments list when the router state is not present.
export function ConfirmationPage() {
  const [searchParams] = useSearchParams();
  const appointmentTypeId = searchParams.get("appointmentTypeId");
  const dateParam = searchParams.get("date");
  const slotId = searchParams.get("slotId");
  const date = fromUrlDate(dateParam);
  const startsAt = slotId ? slotStartsAtFromId(slotId) : undefined;
  const slotMatchesType = Boolean(
    slotId && appointmentTypeId && slotId.startsWith(`${appointmentTypeId}/`),
  );

  if (!appointmentTypeId) {
    return <Navigate to="/types" replace />;
  }

  if (!dateParam || !date || !slotId || !startsAt || !slotMatchesType) {
    const params = new URLSearchParams({ appointmentTypeId });
    return <Navigate to={`/dates?${params.toString()}`} replace />;
  }

  return (
    <ConfirmationScreen
      key={`${appointmentTypeId}|${dateParam}|${slotId}`}
      appointmentTypeId={appointmentTypeId}
      startsAt={startsAt}
    />
  );
}

interface ConfirmationScreenProps {
  appointmentTypeId: string;
  startsAt: string;
}

function ConfirmationScreen({ appointmentTypeId, startsAt }: ConfirmationScreenProps) {
  const location = useLocation();
  const stateAppointment = (location.state as ConfirmationLocationState | null)?.appointment;

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [appointmentType, setAppointmentType] = useState<AppointmentType | null>(null);
  const [appointment, setAppointment] = useState<Appointment | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fromState = isMatchingAppointment(stateAppointment, appointmentTypeId, startsAt);

    const load = fromState
      ? listAppointmentTypes().then((typesResult) => [typesResult, null] as const)
      : Promise.all([listAppointmentTypes(), listAppointments()]).then(
          ([typesResult, appointmentsResult]) => [typesResult, appointmentsResult] as const,
        );

    load
      .then(([typesResult, appointmentsResult]) => {
        if (cancelled) {
          return;
        }
        if (typesResult.error || (appointmentsResult && appointmentsResult.error)) {
          setLoadError(true);
          setLoading(false);
          return;
        }
        const foundType =
          (typesResult.data ?? []).find((type) => type.id === appointmentTypeId) ?? null;
        if (!foundType) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        const foundAppointment = fromState
          ? stateAppointment
          : ((appointmentsResult?.data ?? []).find(
              (item) =>
                item.appointmentTypeId === appointmentTypeId &&
                !Number.isNaN(new Date(item.startsAt).getTime()) &&
                new Date(item.startsAt).getTime() === new Date(startsAt).getTime(),
            ) ?? null);
        if (!foundAppointment) {
          setNotFound(true);
          setLoading(false);
          return;
        }
        setAppointmentType(foundType);
        setAppointment(foundAppointment);
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setLoadError(true);
          setLoading(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [appointmentTypeId, startsAt, stateAppointment]);

  if (loading) {
    return <p className="text-sm text-muted-foreground">Загрузка…</p>;
  }

  if (loadError || notFound || !appointmentType || !appointment) {
    return (
      <section className="mx-auto max-w-sm space-y-4">
        <Card>
          <CardContent className="space-y-3 pt-6 text-center">
            <p className="text-sm font-medium">
              {loadError ? "Не удалось загрузить данные записи" : "Запись не найдена"}
            </p>
            <Button asChild className="w-full">
              <Link to="/types">Записаться ещё</Link>
            </Button>
          </CardContent>
        </Card>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-sm space-y-4">
      <h1 className="text-center text-sm uppercase tracking-wide text-muted-foreground">
        Запись подтверждена
      </h1>
      <Card>
        <CardContent className="space-y-3 pt-6">
          <p className="text-center text-2xl font-semibold tabular-nums">
            {formatSlotTime(appointment.startsAt)} –{" "}
            {formatSlotEnd(appointment.startsAt, appointment.durationMinutes)}
          </p>
          <p className="text-center text-sm text-muted-foreground">
            {formatDay(new Date(appointment.startsAt))} · {timezoneLabel()}
          </p>
          <div className="space-y-2 pt-2">
            <Line
              label="Встреча"
              value={`${appointmentType.name} · ${appointment.durationMinutes} мин`}
            />
            <Line label="Гость" value={appointment.guestName} />
            <Line label="Email" value={appointment.guestEmail} />
          </div>
        </CardContent>
      </Card>
      <p className="text-center text-sm text-muted-foreground">
        Что дальше: можете записаться ещё.
      </p>
      <Button asChild className="w-full">
        <Link to="/types">Записаться ещё</Link>
      </Button>
    </section>
  );
}
