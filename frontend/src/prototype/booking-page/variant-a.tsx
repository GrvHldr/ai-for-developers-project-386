// PROTOTYPE (ticket #15): variant A — «Три экрана».
// The status-quo architecture: three separate screens, one URL per step,
// /types stays a full screen. Genre analogue: Calendly.
import { useEffect, useState } from "react";
import { ru } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  APPOINTMENT_TYPES,
  bookingWindow,
  createBooking,
  dayHasFreeSlots,
  formatDay,
  formatSlotEnd,
  formatSlotTime,
  findType,
  listSlots,
  type Appointment,
  type Slot,
} from "./mock-data";

const STEPS = ["Тип встречи", "День и время", "Данные гостя"];

function StepsHeader({ current }: { current: number }) {
  return (
    <div className="flex items-center gap-2 text-sm">
      {STEPS.map((label, index) => (
        <span key={label} className="flex items-center gap-2">
          {index > 0 && <span className="text-muted-foreground">→</span>}
          <span
            className={
              index === current ? "font-semibold text-foreground" : "text-muted-foreground"
            }
          >
            {index + 1}. {label}
          </span>
        </span>
      ))}
    </div>
  );
}

function UrlFooter({ url }: { url: string }) {
  return <p className="pt-2 text-xs text-muted-foreground">URL шага: {url}</p>;
}

// Variant A is one component that walks through three full screens,
// so the whole flow can be judged on the single prototype route.
export function VariantA() {
  const [screen, setScreen] = useState<"types" | "dates" | "form" | "success">("types");
  const [typeId, setTypeId] = useState<string | null>(null);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [loadedSlots, setLoadedSlots] = useState<{
    key: string;
    slots: Slot[];
  } | null>(null);
  const slotKey = typeId && date ? `${typeId}|${date.getTime()}` : null;
  const slots = slotKey && loadedSlots?.key === slotKey ? loadedSlots.slots : null;
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [booking, setBooking] = useState<Appointment | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const type = typeId ? findType(typeId) : undefined;
  const window = bookingWindow();

  useEffect(() => {
    if (!slotKey || !date || !typeId) return;
    let active = true;
    listSlots(date, typeId).then((result) => {
      if (active) setLoadedSlots({ key: slotKey, slots: result });
    });
    return () => {
      active = false;
    };
  }, [slotKey, date, typeId]);

  function submit() {
    if (!slot) return;
    setSubmitting(true);
    createBooking({
      slotId: slot.id,
      guestName,
      guestEmail,
    }).then((created) => {
      setSubmitting(false);
      setBooking(created);
      setScreen("success");
    });
  }

  if (screen === "success" && booking && type) {
    return (
      <section className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Вы записаны</CardTitle>
            <CardDescription>
              {type.name} · {formatDay(new Date(booking.startsAt))},{" "}
              {formatSlotTime(booking.startsAt)}–
              {formatSlotEnd(booking.startsAt, booking.durationMinutes)}
            </CardDescription>
          </CardHeader>
          <CardContent className="text-sm text-muted-foreground">
            Состав экрана подтверждения не финальный — решается в тикете #21.
          </CardContent>
        </Card>
        <UrlFooter url="/book?...  после записи: экран подтверждения" />
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <StepsHeader current={screen === "types" ? 0 : screen === "dates" ? 1 : 2} />

      {screen === "types" && (
        <div className="space-y-4">
          <h1 className="text-2xl font-semibold tracking-tight">Выберите тип встречи</h1>
          <div className="grid gap-4 md:grid-cols-3">
            {APPOINTMENT_TYPES.map((item) => (
              <Card key={item.id}>
                <CardHeader>
                  <CardTitle>{item.name}</CardTitle>
                  <CardDescription>{item.description}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button
                    className="w-full"
                    onClick={() => {
                      setTypeId(item.id);
                      setDate(undefined);
                      setSlot(null);
                      setScreen("dates");
                    }}
                  >
                    Выбрать время
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
          <UrlFooter url="/types" />
        </div>
      )}

      {screen === "dates" && type && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold tracking-tight">Выберите день и время</h1>
            <Button
              variant="ghost"
              onClick={() => {
                setScreen("types");
                setSlot(null);
              }}
            >
              ← Назад к типам
            </Button>
          </div>
          <p className="text-sm text-muted-foreground">
            {type.name} · {type.durationMinutes} мин · окно записи — 14 дней
          </p>
          <div className="grid gap-6 md:grid-cols-2">
            <Calendar
              mode="single"
              locale={ru}
              selected={date}
              onSelect={(day) => {
                if (!day) return; // повторный клик не снимает выбор
                setDate(day);
                setSlot(null);
              }}
              disabled={[{ before: window.start }, { after: window.end }]}
              startMonth={window.start}
              endMonth={window.end}
              modifiers={{
                free: Array.from({ length: 14 }, (_, index) => {
                  const day = new Date(window.start);
                  day.setDate(day.getDate() + index);
                  return day;
                }).filter((day) => dayHasFreeSlots(day, type.id)),
              }}
              modifiersClassNames={{
                free: "underline decoration-dotted decoration-2 underline-offset-4",
              }}
            />
            <div className="space-y-2">
              <p className="text-sm font-medium">
                {date ? formatDay(date) : "Сначала выберите день"}
              </p>
              {date && slots === null && <p className="text-sm text-muted-foreground">Загрузка…</p>}
              {date && slots?.length === 0 && (
                <p className="text-sm text-muted-foreground">На этот день нет свободных слотов.</p>
              )}
              <div className="grid max-h-80 grid-cols-3 gap-2 overflow-auto pr-1">
                {slots?.map((item) => (
                  <Button
                    key={item.id}
                    variant={slot?.id === item.id ? "default" : "outline"}
                    onClick={() => setSlot(item)}
                  >
                    {formatSlotTime(item.startsAt)}
                  </Button>
                ))}
              </div>
              {slot && (
                <Button className="w-full" onClick={() => setScreen("form")}>
                  Продолжить: {formatSlotTime(slot.startsAt)}
                </Button>
              )}
            </div>
          </div>
          <UrlFooter url={`/dates?appointmentTypeId=${type.id}`} />
        </div>
      )}

      {screen === "form" && type && slot && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold tracking-tight">Данные гостя</h1>
            <Button variant="ghost" onClick={() => setScreen("dates")}>
              ← Назад ко дню
            </Button>
          </div>
          <Card>
            <CardContent className="space-y-4 pt-6">
              <div className="rounded-md bg-muted p-3 text-sm">
                {type.name} · {date && formatDay(date)} · {formatSlotTime(slot.startsAt)}–
                {formatSlotEnd(slot.startsAt, slot.durationMinutes)}
              </div>
              <div className="space-y-2">
                <Label htmlFor="a-name">Имя</Label>
                <Input
                  id="a-name"
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="a-email">Email</Label>
                <Input
                  id="a-email"
                  type="email"
                  value={guestEmail}
                  onChange={(event) => setGuestEmail(event.target.value)}
                />
              </div>
              <Button
                className="w-full"
                disabled={submitting || !guestName || !guestEmail}
                onClick={submit}
              >
                {submitting ? "Записываем…" : "Записаться"}
              </Button>
            </CardContent>
          </Card>
          <UrlFooter url={`/book?appointmentTypeId=${type.id}&slot=${slot.id}`} />
        </div>
      )}
    </section>
  );
}
