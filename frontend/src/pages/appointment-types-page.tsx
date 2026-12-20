import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { listAppointmentTypes } from "@/api/gen";
import type { AppointmentType } from "@/api/gen";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

// Appointment types page: the first step of the booking flow — a guest
// picks a type, then proceeds to day and slot selection.
// TODO: the backend returns an empty list until appointment type creation
// is implemented by the owner.
export function AppointmentTypesPage() {
  const [appointmentTypes, setAppointmentTypes] = useState<AppointmentType[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    listAppointmentTypes().then(({ data, error }) => {
      if (error) {
        setError("Не удалось загрузить типы встреч");
      } else {
        setAppointmentTypes(data ?? []);
      }
      setLoading(false);
    });
  }, []);

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Выберите тип встречи</h1>
        <p className="text-sm text-muted-foreground">
          Запишитесь на звонок в свободное время владельца календаря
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

      {!loading && !error && appointmentTypes.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Пока нет доступных типов встреч</CardTitle>
            <CardDescription>
              Владелец календаря ещё не создал ни одного типа встречи
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        {appointmentTypes.map((appointmentType) => (
          <Card key={appointmentType.id}>
            <CardHeader>
              <CardTitle>{appointmentType.name}</CardTitle>
              <CardDescription>{appointmentType.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Длительность: {appointmentType.durationMinutes} минут
              </p>
            </CardContent>
            <CardFooter>
              <Button asChild>
                <Link to={`/dates?appointmentTypeId=${appointmentType.id}`}>Выбрать время</Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </section>
  );
}
