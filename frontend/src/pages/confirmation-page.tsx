// Confirmation screen: placeholder route for the booked appointment.
// TODO: implement the receipt screen (ticket #25) using the URL triplet
// appointmentTypeId, date and slotId.
export function ConfirmationPage() {
  return (
    <section className="mx-auto max-w-sm space-y-4">
      <h1 className="text-center text-sm uppercase tracking-wide text-muted-foreground">
        Запись подтверждена
      </h1>
      <p className="text-center text-sm text-muted-foreground">Детали записи появятся здесь.</p>
    </section>
  );
}
