import { Link } from "react-router-dom";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

// Landing page: introduces the service and leads to the booking flow
// (appointment type → day → form). Fully static: no API requests, so it
// renders even without a running backend.
const features = [
  "Выбор типа встречи и удобного времени",
  "Быстрое бронирование: достаточно имени и email — свободный слот сразу закрепится за вами",
  "Управление типами встреч и просмотр предстоящих записей в админке",
];

const steps = [
  {
    title: "Выберите тип встречи",
    description: "Определитесь с форматом и длительностью разговора",
  },
  {
    title: "Выберите день и время",
    description: "Свободные слоты доступны на ближайшие две недели",
  },
  {
    title: "Оставьте имя и email",
    description: "Регистрация не требуется, слот закрепится за вами",
  },
];

const facts = ["Без регистрации", "Окно записи — 14 дней", "Даты и время — в вашем часовом поясе"];

export function HomePage() {
  return (
    <section className="space-y-10">
      <div className="grid items-center gap-8 md:grid-cols-2">
        <div className="space-y-4">
          <h1 className="text-3xl font-semibold tracking-tight">
            Запишитесь на звонок в удобное время
          </h1>
          <p className="text-lg text-muted-foreground">
            Выберите тип встречи, день и свободный слот — без регистрации
          </p>
          <Button asChild>
            <Link to="/types">Записаться на звонок</Link>
          </Button>
        </div>
        <Card>
          <CardHeader>
            <CardTitle>Возможности</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-2 pl-5 text-sm text-muted-foreground">
              {features.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold tracking-tight">Как это работает</h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {steps.map((step, index) => (
            <Card key={step.title}>
              <CardHeader>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Шаг {index + 1}
                </p>
                <CardTitle>{step.title}</CardTitle>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{step.description}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        {facts.map((fact) => (
          <Card key={fact}>
            <CardContent className="text-sm font-medium">{fact}</CardContent>
          </Card>
        ))}
      </div>
    </section>
  );
}
