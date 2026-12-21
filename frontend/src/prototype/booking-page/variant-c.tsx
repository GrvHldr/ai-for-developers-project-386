// PROTOTYPE (ticket #15): variant C — «Два экрана, форма в модалке».
// /types stays as a compact list, the second screen holds calendar + slots,
// and the form opens in a modal after a slot is picked (Cal.com's
// BookFormAsModal analogue).
import { useEffect, useState } from "react";
import { ru } from "react-day-picker/locale";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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

export function VariantC() {
  const [screen, setScreen] = useState<"types" | "book" | "success">("types");
  const [typeId, setTypeId] = useState<string | null>(null);
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [loadedSlots, setLoadedSlots] = useState<{
    key: string;
    slots: Slot[];
  } | null>(null);
  const slotKey = typeId && date ? `${typeId}|${date.getTime()}` : null;
  const slots = slotKey && loadedSlots?.key === slotKey ? loadedSlots.slots : null;
  const [picked, setPicked] = useState<Slot | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [booking, setBooking] = useState<Appointment | null>(null);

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
    if (!picked) return;
    setSubmitting(true);
    createBooking({
      slotId: picked.id,
      guestName,
      guestEmail,
    }).then((created) => {
      setSubmitting(false);
      setBooking(created);
      setPicked(null);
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
        <p className="pt-2 text-xs text-muted-foreground">
          URL шага: экран подтверждения (в Cal.com — /booking/{"{uid}"})
        </p>
      </section>
    );
  }

  if (screen === "types") {
    return (
      <section className="space-y-4">
        <h1 className="text-2xl font-semibold tracking-tight">Выберите тип встречи</h1>
        <Card>
          <CardContent className="p-0">
            {APPOINTMENT_TYPES.map((item, index) => (
              <button
                key={item.id}
                type="button"
                className={`flex w-full items-center justify-between px-6 py-4 text-left hover:bg-muted ${
                  index > 0 ? "border-t" : ""
                }`}
                onClick={() => {
                  setTypeId(item.id);
                  setDate(undefined);
                  setPicked(null);
                  setScreen("book");
                }}
              >
                <span>
                  <span className="block font-medium">{item.name}</span>
                  <span className="block text-sm text-muted-foreground">{item.description}</span>
                </span>
                <span className="text-sm text-muted-foreground">{item.durationMinutes} мин →</span>
              </button>
            ))}
          </CardContent>
        </Card>
        <p className="pt-2 text-xs text-muted-foreground">URL шага: /types</p>
      </section>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold tracking-tight">Выберите день и время</h1>
        <Button
          variant="ghost"
          onClick={() => {
            setScreen("types");
            setPicked(null);
          }}
        >
          ← Другой тип
        </Button>
      </div>
      <p className="text-sm text-muted-foreground">
        {type?.name} · {type?.durationMinutes} мин · окно записи — 14 дней
      </p>

      <div className="grid gap-6 md:grid-cols-2">
        <Calendar
          mode="single"
          locale={ru}
          selected={date}
          onSelect={(day) => {
            if (!day) return;
            setDate(day);
            setPicked(null);
          }}
          disabled={[{ before: window.start }, { after: window.end }]}
          startMonth={window.start}
          endMonth={window.end}
          modifiers={{
            free: Array.from({ length: 14 }, (_, index) => {
              const day = new Date(window.start);
              day.setDate(day.getDate() + index);
              return day;
            }).filter((day) => dayHasFreeSlots(day, typeId ?? "")),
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
                variant={picked?.id === item.id ? "default" : "outline"}
                onClick={() => setPicked(item)}
              >
                {formatSlotTime(item.startsAt)}
              </Button>
            ))}
          </div>
        </div>
      </div>

      <Dialog
        open={picked !== null}
        onOpenChange={(open) => {
          if (!open) setPicked(null);
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Данные гостя</DialogTitle>
            <DialogDescription>
              {type?.name} · {date && formatDay(date)} · {picked && formatSlotTime(picked.startsAt)}
              –{picked && formatSlotEnd(picked.startsAt, picked.durationMinutes)}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="c-name">Имя</Label>
            <Input
              id="c-name"
              value={guestName}
              onChange={(event) => setGuestName(event.target.value)}
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="c-email">Email</Label>
            <Input
              id="c-email"
              type="email"
              value={guestEmail}
              onChange={(event) => setGuestEmail(event.target.value)}
            />
          </div>
          <DialogFooter>
            <Button disabled={submitting || !guestName || !guestEmail} onClick={submit}>
              {submitting ? "Записываем…" : "Записаться"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <p className="pt-2 text-xs text-muted-foreground">
        URL шага: /book?appointmentTypeId={typeId}
        {picked ? `&slot=${picked.id}` : ""}
      </p>
    </section>
  );
}
