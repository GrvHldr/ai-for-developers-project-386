import { useEffect, useState } from 'react'

import { listEvents } from '@/api/gen'
import type { Event as BookedEvent } from '@/api/gen'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'

// Admin page: the calendar owner's workspace.
// TODO: add a meeting type creation form wired to the API.
export function AdminPage() {
  const [events, setEvents] = useState<BookedEvent[]>([])
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    listEvents().then(({ data, error }) => {
      if (error) {
        setError('Не удалось загрузить события')
      } else {
        setEvents(data ?? [])
      }
      setLoading(false)
    })
  }, [])

  return (
    <section className="space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Администрирование
        </h1>
        <p className="text-sm text-muted-foreground">
          Управляйте типами встреч и следите за предстоящими событиями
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

      {!loading && !error && events.length === 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Событий пока нет</CardTitle>
            <CardDescription>
              Здесь появятся звонки, записанные пользователями
            </CardDescription>
          </CardHeader>
        </Card>
      )}

      <div className="space-y-4">
        {events.map((event) => (
          <Card key={event.id}>
            <CardHeader>
              <CardTitle>{event.guestName}</CardTitle>
              <CardDescription>{event.guestEmail}</CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <p>
                Начало:{' '}
                {new Date(event.startsAt).toLocaleString('ru-RU', {
                  dateStyle: 'medium',
                  timeStyle: 'short',
                })}
              </p>
              <p>Длительность: {event.durationMinutes} минут</p>
            </CardContent>
          </Card>
        ))}
      </div>
    </section>
  )
}
