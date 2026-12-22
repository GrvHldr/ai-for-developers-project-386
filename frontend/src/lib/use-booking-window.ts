import { useEffect, useState } from "react";

import { bookingWindow, toUrlDate, type BookingWindow } from "@/lib/booking-dates";

// Tracks the browser-local 14-day booking window while a screen stays open,
// refreshing when the local day rolls over (or the tab regains focus).
export function useBookingWindow(): BookingWindow {
  const [dateWindow, setDateWindow] = useState<BookingWindow>(() => bookingWindow());

  useEffect(() => {
    const refresh = () => {
      const next = bookingWindow();
      setDateWindow((previous) =>
        toUrlDate(previous.start) === toUrlDate(next.start) ? previous : next,
      );
    };

    const interval = window.setInterval(refresh, 60_000);
    window.addEventListener("focus", refresh);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);

  return dateWindow;
}
