import { Route, Routes } from "react-router-dom";

import { AppLayout } from "@/components/app-layout";
import { AdminPage } from "@/pages/admin-page";
import { BookingPage } from "@/pages/booking-page";
import { DayPickerPage } from "@/pages/day-picker-page";
import { HomePage } from "@/pages/home-page";

// Application routes.
// TODO: booking pages will receive real route params (appointment type, slot)
// once the booking domain logic is implemented.
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="dates" element={<DayPickerPage />} />
        <Route path="book" element={<BookingPage />} />
        <Route path="admin" element={<AdminPage />} />
      </Route>
    </Routes>
  );
}
