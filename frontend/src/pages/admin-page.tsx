import { useEffect, useState } from "react";

import { listAppointments } from "@/api/gen";
import type { Appointment as BookedAppointment } from "@/api/gen";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

// Admin page: the calendar owner's workspace.
// TODO: add an appointment type creation form wired to the API.
export function AdminPage() {
  const [appointments, setAppointments] = useState<BookedAppointment[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listAppointments().then(({ data, error }) => {
      if (error) {
        setError("Не удалось загрузить встречи");
      } else {
        setAppointments(data ?? []);
      }
      setLoading(false);
    });
  }, []);

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Администрирование</h1>
        <p className="text-sm text-muted-foreground">
          Управляйте типами встреч и следите за предстоящими встречами
        </p>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Загрузка…</p>}

      {error && (
        <Card>
          <CardHeader>
            <CardTitle>{error}</CardTitle>
            <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!loading && !error && appointments.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Встреч пока нет</CardTitle>
            <CardDescription>Здесь появятся звонки, записанные пользователями</CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="space-y-4">
        {appointments.map((appointment) => (
          <Card key={appointment.id}>
            <CardHeader>
              <CardTitle>{appointment.guestName}</CardTitle>
              <CardDescription>{appointment.guestEmail}</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p>
                Начало:{" "}
                {new Date(appointment.startsAt).toLocaleString("ru-RU", {
                  dateStyle: "medium",
                  timeStyle: "short",
                })}
              </p>
              <p>Длительность: {appointment.durationMinutes} минут</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
