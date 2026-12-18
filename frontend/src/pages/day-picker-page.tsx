import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

// Day picker page: a placeholder for the calendar view.
// TODO: render a month calendar limited by the 14-day booking window,
// disable past days and load free slots for the selected date.
export function DayPickerPage() {
  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Выберите день
        </h1>
        <p className="text-sm text-muted-foreground">
          Доступны дни в пределах ближайших двух недель
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Календарь в разработке</CardTitle>
          <CardDescription>
            Здесь появится календарь на текущий месяц
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid aspect-square max-w-md grid-cols-7 gap-1 rounded-md border p-2">
            {Array.from({ length: 28 }, (_, day) => (
              // Placeholder cells: a real calendar arrives with the
              // booking domain logic.
              <div
                key={day}
                className="flex items-center justify-center rounded-sm bg-muted text-xs text-muted-foreground"
              >
                {day + 1}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </section>
  )
}
