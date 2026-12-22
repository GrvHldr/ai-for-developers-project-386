// PROTOTYPE — throwaway. Answers the wayfinder ticket
// "Как выглядит страница предстоящих встреч" (/appointments): three
// structurally different variants of the owner's upcoming appointments page,
// switchable via ?variant=A|B|C on the throwaway route /prototype/appointments.
// Not for merge: fold the winning variant into real code and move this file,
// the variants and the switcher to a throwaway branch.
//
// The contract decision (optional `upcoming=true` filter and server-filled
// `appointmentTypeName`) is not implemented yet, so the page filters by
// startsAt and joins type names on the client — stand-ins only for the
// prototype. Time behaviour: meetings disappear live once their start passes
// (a ticking clock), and the list refetches on window focus. The bar at the
// bottom simulates loading/error/empty states and fast-forwards the clock.
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";

import { listAppointments, listAppointmentTypes } from "@/api/gen";
import type { Appointment } from "@/api/gen";
import { PrototypeSwitcher } from "@/components/prototype-switcher";
import type { PrototypeVariant } from "@/components/prototype-switcher";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  addDays,
  formatDay,
  formatSlotEnd,
  formatSlotTime,
  startOfToday,
  timezoneLabel,
  toUrlDate,
} from "@/lib/booking-dates";

interface UpcomingAppointment {
  id: string;
  guestName: string;
  guestEmail: string;
  typeName: string;
  startsAt: string;
  durationMinutes: number;
}

type ViewStatus = "loading" | "error" | "empty" | "ready";
type SimState = "real" | "loading" | "error" | "empty";

interface VariantProps {
  status: ViewStatus;
  appointments: UpcomingAppointment[];
  now: Date;
}

const VARIANTS: readonly PrototypeVariant[] = [
  { key: "A", name: "Лента по дням" },
  { key: "B", name: "Карточки" },
  { key: "C", name: "Таблица" },
];

const STATE_OPTIONS: readonly { key: SimState; label: string }[] = [
  { key: "real", label: "Данные" },
  { key: "loading", label: "Загрузка" },
  { key: "error", label: "Ошибка" },
  { key: "empty", label: "Пусто" },
];

function plural(count: number, one: string, few: string, many: string): string {
  const mod10 = count % 10;
  const mod100 = count % 100;
  if (mod10 === 1 && mod100 !== 11) {
    return one;
  }
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) {
    return few;
  }
  return many;
}

function formatInterval(item: UpcomingAppointment): string {
  return `${formatSlotTime(item.startsAt)}–${formatSlotEnd(item.startsAt, item.durationMinutes)}`;
}

function isSameLocalDay(left: Date, right: Date): boolean {
  return toUrlDate(left) === toUrlDate(right);
}

function shortDayLabel(date: Date): string {
  return date.toLocaleDateString("ru-RU", { weekday: "short", day: "numeric", month: "short" });
}

function dayHeading(day: Date, now: Date): string {
  const today = startOfToday(now);
  const base = formatDay(day);
  if (isSameLocalDay(day, today)) {
    return `Сегодня · ${base}`;
  }
  if (isSameLocalDay(day, addDays(today, 1))) {
    return `Завтра · ${base}`;
  }
  return base.charAt(0).toUpperCase() + base.slice(1);
}

interface DayGroup {
  dayKey: string;
  day: Date;
  items: UpcomingAppointment[];
}

function groupByDay(appointments: UpcomingAppointment[]): DayGroup[] {
  const groups: DayGroup[] = [];
  for (const item of appointments) {
    const startsAt = new Date(item.startsAt);
    const dayKey = toUrlDate(startsAt);
    const group = groups.find((candidate) => candidate.dayKey === dayKey);
    const day = new Date(startsAt.getFullYear(), startsAt.getMonth(), startsAt.getDate());
    if (group) {
      group.items.push(item);
    } else {
      groups.push({ dayKey, day, items: [item] });
    }
  }
  return groups;
}

function SkeletonBar({ className }: { className: string }) {
  return <div className={`animate-pulse rounded-md bg-muted ${className}`} />;
}

// Variant A — agenda grouped by day: sticky day headers with per-day counts,
// each meeting a border-separated row (time column, guest, type pill).
function VariantADays({ status, appointments, now }: VariantProps) {
  if (status === "loading") {
    return (
      <div className="space-y-8" aria-label="Загрузка">
        {[0, 1].map((section) => (
          <div key={section} className="space-y-3">
            <SkeletonBar className="h-4 w-56" />
            {[0, 1, 2].map((row) => (
              <div key={row} className="flex items-center gap-6 border-t pt-3">
                <div className="space-y-1.5">
                  <SkeletonBar className="h-4 w-24" />
                  <SkeletonBar className="h-3 w-14" />
                </div>
                <div className="flex-1 space-y-1.5">
                  <SkeletonBar className="h-4 w-40" />
                  <SkeletonBar className="h-3 w-52" />
                </div>
                <SkeletonBar className="h-5 w-24 rounded-full" />
              </div>
            ))}
          </div>
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm">
        <p className="font-medium">Не удалось загрузить встречи</p>
        <p className="text-muted-foreground">Проверьте, что backend-сервер запущен</p>
      </div>
    );
  }

  if (status === "empty") {
    return (
      <div className="py-12 text-center text-sm">
        <p className="font-medium">Предстоящих встреч нет</p>
        <p className="mt-1 text-muted-foreground">Когда гость запишется, встреча появится здесь.</p>
      </div>
    );
  }

  const groups = groupByDay(appointments);
  return (
    <div className="space-y-8">
      {groups.map((group) => (
        <section key={group.dayKey} className="space-y-1">
          <div className="flex items-baseline justify-between gap-4 border-b pb-2">
            <h2 className="text-sm font-medium">{dayHeading(group.day, now)}</h2>
            <span className="text-xs tabular-nums text-muted-foreground">
              {group.items.length} {plural(group.items.length, "встреча", "встречи", "встреч")}
            </span>
          </div>
          <ul className="divide-y">
            {group.items.map((item) => (
              <li
                key={item.id}
                className="grid grid-cols-[96px_minmax(0,1fr)] gap-x-4 gap-y-1 py-3 sm:grid-cols-[112px_minmax(0,1fr)_auto]"
              >
                <div className="space-y-0.5">
                  <p className="font-medium tabular-nums">{formatInterval(item)}</p>
                  <p className="text-xs tabular-nums text-muted-foreground">
                    {item.durationMinutes} мин
                  </p>
                </div>
                <div className="min-w-0 space-y-0.5">
                  <p className="font-medium">{item.guestName}</p>
                  <p className="truncate text-sm text-muted-foreground">{item.guestEmail}</p>
                </div>
                <span className="justify-self-start rounded-full bg-muted px-2.5 py-0.5 text-xs font-medium sm:justify-self-end">
                  {item.typeName}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

// Variant B — flat chronological grid of cards, one card per meeting with
// the guest as the title and the type as a pill in the card corner.
function VariantBCards({ status, appointments }: VariantProps) {
  if (status === "loading") {
    return (
      <div className="grid gap-4 sm:grid-cols-2" aria-label="Загрузка">
        {[0, 1, 2, 3].map((card) => (
          <Card key={card}>
            <CardContent className="space-y-3">
              <SkeletonBar className="h-4 w-36" />
              <SkeletonBar className="h-3 w-48" />
              <SkeletonBar className="h-3 w-40" />
            </CardContent>
          </Card>
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Не удалось загрузить встречи</CardTitle>
          <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  if (status === "empty") {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Предстоящих встреч нет</CardTitle>
          <CardDescription>Когда гость запишется, встреча появится здесь</CardDescription>
        </CardHeader>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted-foreground">
        Предстоящих встреч:{" "}
        <span className="font-medium tabular-nums text-foreground">{appointments.length}</span>
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        {appointments.map((item) => (
          <Card key={item.id}>
            <CardHeader>
              <CardTitle>{item.guestName}</CardTitle>
              <CardDescription>{item.guestEmail}</CardDescription>
              <CardAction>
                <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium">
                  {item.typeName}
                </span>
              </CardAction>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-muted-foreground">
              <p>
                <span className="font-medium tabular-nums text-foreground">
                  {formatInterval(item)}
                </span>{" "}
                · {shortDayLabel(new Date(item.startsAt))}
              </p>
              <p className="tabular-nums">{item.durationMinutes} мин</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}

// Variant C — dense table (Когда / Тип встречи / Гость / Email /
// Длительность) for scanning many meetings at once.
function VariantCTable({ status, appointments }: VariantProps) {
  if (status === "loading") {
    return (
      <div
        className="space-y-3 rounded-xl px-4 py-4 ring-1 ring-foreground/10"
        aria-label="Загрузка"
      >
        {[0, 1, 2].map((row) => (
          <div key={row} className="flex items-center gap-8">
            <SkeletonBar className="h-4 w-28" />
            <SkeletonBar className="h-4 w-32" />
            <SkeletonBar className="h-4 w-36" />
            <SkeletonBar className="h-4 flex-1" />
            <SkeletonBar className="h-4 w-16" />
          </div>
        ))}
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="rounded-xl px-4 py-4 text-sm ring-1 ring-foreground/10">
        <p className="font-medium">Не удалось загрузить встречи</p>
        <p className="text-muted-foreground">Проверьте, что backend-сервер запущен</p>
      </div>
    );
  }

  if (status === "empty") {
    return (
      <div className="rounded-xl px-4 py-12 text-center text-sm ring-1 ring-foreground/10">
        <p className="font-medium">Предстоящих встреч нет</p>
        <p className="mt-1 text-muted-foreground">Когда гость запишется, встреча появится здесь.</p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-muted-foreground">
        Предстоящих встреч:{" "}
        <span className="font-medium tabular-nums text-foreground">{appointments.length}</span>
      </p>
      <div className="overflow-x-auto rounded-xl ring-1 ring-foreground/10">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/60 text-xs uppercase tracking-wide text-muted-foreground">
            <tr>
              <th className="px-4 py-2.5 font-medium">Когда</th>
              <th className="px-4 py-2.5 font-medium">Тип встречи</th>
              <th className="px-4 py-2.5 font-medium">Гость</th>
              <th className="px-4 py-2.5 font-medium">Email</th>
              <th className="px-4 py-2.5 text-right font-medium">Длительность</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {appointments.map((item) => (
              <tr key={item.id} className="hover:bg-muted/40">
                <td className="whitespace-nowrap px-4 py-3">
                  <div className="font-medium tabular-nums">{formatInterval(item)}</div>
                  <div className="text-xs text-muted-foreground">
                    {shortDayLabel(new Date(item.startsAt))}
                  </div>
                </td>
                <td className="px-4 py-3">{item.typeName}</td>
                <td className="px-4 py-3 font-medium">{item.guestName}</td>
                <td className="px-4 py-3 text-muted-foreground">{item.guestEmail}</td>
                <td className="px-4 py-3 text-right tabular-nums">{item.durationMinutes} мин</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function chipClass(active: boolean): string {
  return `rounded-md px-1.5 py-0.5 transition-colors ${
    active ? "bg-background text-foreground" : "hover:bg-background/15"
  }`;
}

// Throwaway prototype page: loads real appointments, filters them by a
// ticking clock, and lets the switcher bar flip variants and simulate states.
export function AppointmentsPrototypePage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const variantKey =
    VARIANTS.find((variant) => variant.key === searchParams.get("variant"))?.key ?? "A";
  const simState: SimState =
    STATE_OPTIONS.find((option) => option.key === searchParams.get("state"))?.key ?? "real";

  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [typeNames, setTypeNames] = useState<Record<string, string>>({});
  const [realStatus, setRealStatus] = useState<"loading" | "error" | "ready">("loading");

  useEffect(() => {
    let cancelled = false;

    async function load(initial: boolean) {
      try {
        const [appointmentsResult, typesResult] = await Promise.all([
          listAppointments(),
          listAppointmentTypes(),
        ]);
        if (cancelled) {
          return;
        }
        if (appointmentsResult.error || typesResult.error) {
          if (initial) {
            setRealStatus("error");
          }
          return;
        }
        setAppointments(appointmentsResult.data ?? []);
        const names: Record<string, string> = {};
        for (const type of typesResult.data ?? []) {
          names[type.id] = type.name;
        }
        setTypeNames(names);
        setRealStatus("ready");
      } catch {
        if (!cancelled && initial) {
          setRealStatus("error");
        }
      }
    }

    void load(true);
    function handleFocus() {
      void load(false);
    }
    window.addEventListener("focus", handleFocus);
    return () => {
      cancelled = true;
      window.removeEventListener("focus", handleFocus);
    };
  }, []);

  const [clock, setClock] = useState(() => Date.now());
  const [offsetMinutes, setOffsetMinutes] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => setClock(Date.now()), 5_000);
    return () => window.clearInterval(timer);
  }, []);

  const now = useMemo(() => new Date(clock + offsetMinutes * 60_000), [clock, offsetMinutes]);

  const upcoming = useMemo<UpcomingAppointment[]>(() => {
    const cutoff = now.getTime();
    return appointments
      .filter((appointment) => new Date(appointment.startsAt).getTime() > cutoff)
      .map((appointment) => ({
        id: appointment.id,
        guestName: appointment.guestName,
        guestEmail: appointment.guestEmail,
        typeName: typeNames[appointment.appointmentTypeId] ?? "Тип встречи",
        startsAt: appointment.startsAt,
        durationMinutes: appointment.durationMinutes,
      }))
      .sort(
        (left, right) => new Date(left.startsAt).getTime() - new Date(right.startsAt).getTime(),
      );
  }, [appointments, typeNames, now]);

  const status: ViewStatus =
    simState === "loading"
      ? "loading"
      : simState === "error"
        ? "error"
        : simState === "empty"
          ? "empty"
          : realStatus === "loading"
            ? "loading"
            : realStatus === "error"
              ? "error"
              : upcoming.length === 0
                ? "empty"
                : "ready";

  const variantProps: VariantProps = {
    status,
    appointments: status === "ready" ? upcoming : [],
    now,
  };

  function selectState(next: SimState) {
    setSearchParams(
      (previous) => {
        const params = new URLSearchParams(previous);
        params.set("state", next);
        return params;
      },
      { replace: true },
    );
  }

  return (
    <section className="space-y-6 pb-48">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Предстоящие встречи</h1>
        <p className="text-sm text-muted-foreground">
          Только встречи, которые ещё не начались · {timezoneLabel(now)}
        </p>
      </div>

      {variantKey === "A" && <VariantADays {...variantProps} />}
      {variantKey === "B" && <VariantBCards {...variantProps} />}
      {variantKey === "C" && <VariantCTable {...variantProps} />}

      <PrototypeSwitcher variants={VARIANTS}>
        <div className="flex items-center gap-1">
          <span className="text-background/60">Состояние:</span>
          {STATE_OPTIONS.map((option) => (
            <button
              key={option.key}
              type="button"
              className={chipClass(simState === option.key)}
              onClick={() => selectState(option.key)}
            >
              {option.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-1">
          <span className="tabular-nums text-background/60">
            Сейчас {formatSlotTime(now.toISOString())}
            {offsetMinutes > 0 ? ` (+${offsetMinutes} мин)` : ""}
          </span>
          <button
            type="button"
            className={chipClass(false)}
            onClick={() => setOffsetMinutes((value) => value + 5)}
          >
            +5 мин
          </button>
          <button
            type="button"
            className={chipClass(false)}
            onClick={() => setOffsetMinutes((value) => value + 30)}
          >
            +30 мин
          </button>
          <button type="button" className={chipClass(false)} onClick={() => setOffsetMinutes(0)}>
            сброс
          </button>
        </div>
      </PrototypeSwitcher>
    </section>
  );
}
