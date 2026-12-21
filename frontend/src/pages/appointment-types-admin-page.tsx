import { useEffect, useState } from "react";
import type { FormEvent } from "react";

import { createAppointmentType, listAppointmentTypes } from "@/api/gen";
import type { AppointmentType, ErrorResponse } from "@/api/gen";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function getErrorMessage(error: unknown): string {
  if (error && typeof error === "object" && "message" in error) {
    const { message } = error as ErrorResponse;
    if (typeof message === "string" && message.length > 0) {
      return message;
    }
  }
  return "Не удалось создать тип встречи";
}

// Admin appointment types page: the calendar owner creates appointment
// types and sees the current list returned by the same GET endpoint
// guests use.
export function AppointmentTypesAdminPage() {
  const [appointmentTypes, setAppointmentTypes] = useState<AppointmentType[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [durationMinutes, setDurationMinutes] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function refreshAppointmentTypes() {
    const { data, error } = await listAppointmentTypes();
    if (error) {
      setListError("Не удалось загрузить типы встреч");
    } else {
      setListError(null);
      setAppointmentTypes(data ?? []);
    }
  }

  useEffect(() => {
    listAppointmentTypes().then(({ data, error }) => {
      if (error) {
        setListError("Не удалось загрузить типы встреч");
      } else {
        setListError(null);
        setAppointmentTypes(data ?? []);
      }
      setLoading(false);
    });
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setSubmitting(true);

    const { error } = await createAppointmentType({
      body: {
        name,
        description,
        durationMinutes: Number(durationMinutes),
      },
    });

    if (error) {
      setFormError(getErrorMessage(error));
      setSubmitting(false);
      return;
    }

    setName("");
    setDescription("");
    setDurationMinutes("");
    await refreshAppointmentTypes();
    setSubmitting(false);
  }

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Типы встреч</h1>
        <p className="text-sm text-muted-foreground">
          Создавайте типы встреч, которые гости увидят на странице записи
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Новый тип встречи</CardTitle>
          <CardDescription>Название, описание и длительность звонка</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-4" onSubmit={handleSubmit}>
            <div className="space-y-2">
              <Label htmlFor="appointment-type-name">Название</Label>
              <Input
                id="appointment-type-name"
                value={name}
                onChange={(event) => setName(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appointment-type-description">Описание</Label>
              <Input
                id="appointment-type-description"
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="appointment-type-duration">Длительность (минут)</Label>
              <Input
                id="appointment-type-duration"
                type="number"
                value={durationMinutes}
                onChange={(event) => setDurationMinutes(event.target.value)}
              />
            </div>

            {formError && (
              <p role="alert" className="text-sm text-destructive">
                {formError}
              </p>
            )}

            <Button type="submit" disabled={submitting}>
              Создать тип встречи
            </Button>
          </form>
        </CardContent>
      </Card>

      {loading && <p className="text-sm text-muted-foreground">Загрузка…</p>}

      {listError && (
        <Card>
          <CardHeader>
            <CardTitle>{listError}</CardTitle>
            <CardDescription>Проверьте, что backend-сервер запущен</CardDescription>
          </CardHeader>
        </Card>
      )}

      {!loading && !listError && appointmentTypes.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Типов встреч пока нет</CardTitle>
            <CardDescription>Создайте первый тип встречи через форму выше</CardDescription>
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
          </Card>
        ))}
      </div>
    </section>
  );
}
