import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'

import { listMeetingTypes } from '@/api/gen'
import type { MeetingType } from '@/api/gen'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

// Home page: lists meeting types a guest can book.
// TODO: the backend returns an empty list until meeting type creation
// is implemented by the owner.
export function HomePage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listMeetingTypes().then(({ data, error }) => {
      if (error) {
        setError('Не удалось загрузить типы встреч')
      } else {
        setMeetingTypes(data ?? [])
      }
      setLoading(false)
    })
  }, [])

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Выберите тип встречи
        </h1>
        <p className="text-sm text-muted-foreground">
          Запишитесь на звонок в свободное время владельца календаря
        </p>
      </div>

      {loading && <p className="text-sm text-muted-foreground">Загрузка…</p>}

      {error && (
        <Card>
          <CardHeader>
            <CardTitle>{error}</CardTitle>
            <CardDescription>
              Проверьте, что backend-сервер запущен
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      {!loading && !error && meetingTypes.length === 0 && (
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
        {meetingTypes.map((meetingType) => (
          <Card key={meetingType.id}>
            <CardHeader>
              <CardTitle>{meetingType.name}</CardTitle>
              <CardDescription>{meetingType.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-sm text-muted-foreground">
                Длительность: {meetingType.durationMinutes} минут
              </p>
            </CardContent>
            <CardFooter>
              <Button asChild>
                <Link to={`/dates?meetingTypeId=${meetingType.id}`}>
                  Выбрать время
                </Link>
              </Button>
            </CardFooter>
          </Card>
        ))}
      </div>
    </section>
  )
}
