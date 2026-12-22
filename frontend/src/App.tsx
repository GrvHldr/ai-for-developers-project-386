import { Route, Routes } from "react-router-dom";

import { AppLayout } from "@/components/app-layout";
import { AdminPage } from "@/pages/admin-page";
import { AppointmentsPrototypePage } from "@/pages/appointments-prototype-page";
import { AppointmentTypesAdminPage } from "@/pages/appointment-types-admin-page";
import { AppointmentTypesPage } from "@/pages/appointment-types-page";
import { BookingPage } from "@/pages/booking-page";
import { ConfirmationPage } from "@/pages/confirmation-page";
import { DayPickerPage } from "@/pages/day-picker-page";
import { HomePage } from "@/pages/home-page";

// Application routes: "/" is the static landing page, the booking flow
// starts at "/types" (appointment type → day → form → confirmation).
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="types" element={<AppointmentTypesPage />} />
        <Route path="dates" element={<DayPickerPage />} />
        <Route path="book" element={<BookingPage />} />
        <Route path="confirmation" element={<ConfirmationPage />} />
        <Route path="admin" element={<AdminPage />} />
        <Route path="admin/types" element={<AppointmentTypesAdminPage />} />
        {/* Throwaway prototype route; see appointments-prototype-page.tsx. */}
        <Route path="prototype/appointments" element={<AppointmentsPrototypePage />} />
      </Route>
    </Routes>
  );
}
