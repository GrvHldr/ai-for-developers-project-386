// PROTOTYPE (ticket #15): variant B — «Единый экран».
// Cal.com-style architecture: type selector, calendar, slot list and the
// form all live on one screen; /types disappears as a separate step.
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
  listSlots,
  type Appointment,
  type Slot,
} from "./mock-data";

export function VariantB() {
  const [typeId, setTypeId] = useState<string>(APPOINTMENT_TYPES[0].id);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [slot, setSlot] = useState<Slot | null>(null);
  const [loadedSlots, setLoadedSlots] = useState<{
    key: string;
    slots: Slot[];
  } | null>(null);
  const slotKey = date ? `${typeId}|${date.getTime()}` : null;
  const slots = slotKey && loadedSlots?.key === slotKey ? loadedSlots.slots : null;
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState<Appointment | null>(null);

  const type = APPOINTMENT_TYPES.find((item) => item.id === typeId);
  const window = bookingWindow();

  useEffect(() => {
    if (!slotKey || !date) return;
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
    });
  }

  if (booking && type) {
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
        <p className="pt-2 text-xs text-muted-foreground">
          URL: тот же экран после записи (в Cal.com — отдельный /booking/uid)
        </p>
      </section>
    );
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Записаться на звонок</h1>
        <p className="text-sm text-muted-foreground">Тип, день, время и данные — на одном экране</p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {APPOINTMENT_TYPES.map((item) => (
          <Button
            key={item.id}
            size="sm"
            variant={item.id === typeId ? "default" : "outline"}
            onClick={() => {
              setTypeId(item.id);
              setSlot(null);
            }}
          >
            {item.name} · {item.durationMinutes} мин
          </Button>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Calendar
          mode="single"
          locale={ru}
          selected={date}
          onSelect={(day) => {
            if (!day) return;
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
            }).filter((day) => dayHasFreeSlots(day, typeId)),
          }}
          modifiersClassNames={{
            free: "underline decoration-dotted decoration-2 underline-offset-4",
          }}
        />
        <div className="space-y-2">
          <p className="text-sm font-medium">{date ? formatDay(date) : "Выберите день"}</p>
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
        </div>
      </div>

      {slot && type && (
        <Card>
          <CardHeader>
            <CardTitle>Данные гостя</CardTitle>
            <CardDescription>
              {type.name} · {date && formatDay(date)} · {formatSlotTime(slot.startsAt)}–
              {formatSlotEnd(slot.startsAt, slot.durationMinutes)}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="b-name">Имя</Label>
                <Input
                  id="b-name"
                  value={guestName}
                  onChange={(event) => setGuestName(event.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="b-email">Email</Label>
                <Input
                  id="b-email"
                  type="email"
                  value={guestEmail}
                  onChange={(event) => setGuestEmail(event.target.value)}
                />
              </div>
            </div>
            <Button disabled={submitting || !guestName || !guestEmail} onClick={submit}>
              {submitting ? "Записываем…" : "Записаться"}
            </Button>
          </CardContent>
        </Card>
      )}

      <p className="pt-2 text-xs text-muted-foreground">
        URL: один на весь выбор — /book?appointmentTypeId={typeId}
        {slot ? `&slot=${slot.id}` : ""} (выживание состояния — тикет #18)
      </p>
    </section>
  );
}
