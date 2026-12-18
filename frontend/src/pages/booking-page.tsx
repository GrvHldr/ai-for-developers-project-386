import { useState } from 'react'

import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'

// Booking page: a placeholder for the guest booking form.
// TODO: receive the selected slot from the day picker and submit
// the booking through the generated SDK client.
export function BookingPage() {
  const [guestName, setGuestName] = useState('')
  const [guestEmail, setGuestEmail] = useState('')

  // TODO: send the booking request once the backend implements it.
  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
  }

  return (
    <section className="mx-auto max-w-md space-y-6">
      <div className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Запись на звонок
        </h1>
        <p className="text-sm text-muted-foreground">
          Оставьте имя и email, чтобы закрепить выбранный слот
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Ваши данные</CardTitle>
          <CardDescription>Регистрация не требуется</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            id="booking-form"
            className="space-y-4"
            onSubmit={handleSubmit}
          >
            <div className="space-y-2">
              <Label htmlFor="guest-name">Имя</Label>
              <Input
                id="guest-name"
                value={guestName}
                onChange={(event) => setGuestName(event.target.value)}
                placeholder="Как к вам обращаться"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="guest-email">Email</Label>
              <Input
                id="guest-email"
                type="email"
                value={guestEmail}
                onChange={(event) => setGuestEmail(event.target.value)}
                placeholder="you@example.com"
                required
              />
            </div>
          </form>
        </CardContent>
        <CardFooter>
          <Button type="submit" form="booking-form" className="w-full">
            Записаться
          </Button>
        </CardFooter>
      </Card>
    </section>
  )
}
