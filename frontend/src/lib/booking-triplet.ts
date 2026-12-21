import {
  bookingWindow,
  fromUrlDate,
  isWithinWindow,
  slotStartsAtFromId,
  type BookingWindow,
} from "@/lib/booking-dates";

export interface BookingTriplet {
  appointmentTypeId: string;
  date: Date;
  dateParam: string;
  slotId: string;
}

export interface ConfirmationTriplet extends BookingTriplet {
  startsAt: string;
}

export type BookingTripletResolution<T extends BookingTriplet = BookingTriplet> =
  | { status: "ok"; triplet: T }
  | { status: "redirect"; to: string };

export function resolveBookingTriplet(
  searchParams: URLSearchParams,
  mode: "confirmation",
): BookingTripletResolution<ConfirmationTriplet>;
export function resolveBookingTriplet(
  searchParams: URLSearchParams,
  mode: "booking",
  window?: BookingWindow,
): BookingTripletResolution<BookingTriplet>;
export function resolveBookingTriplet(
  searchParams: URLSearchParams,
  mode: "booking" | "confirmation",
  window: BookingWindow = bookingWindow(),
): BookingTripletResolution<BookingTriplet & { startsAt?: string }> {
  const appointmentTypeId = searchParams.get("appointmentTypeId");
  if (!appointmentTypeId) {
    return { status: "redirect", to: "/types" };
  }

  const redirectToDates = (): BookingTripletResolution => {
    const params = new URLSearchParams({ appointmentTypeId });
    return { status: "redirect", to: `/dates?${params.toString()}` };
  };

  const dateParam = searchParams.get("date");
  const date = fromUrlDate(dateParam);
  if (!dateParam || !date) {
    return redirectToDates();
  }

  const slotId = searchParams.get("slotId");
  if (!slotId) {
    return redirectToDates();
  }

  if (mode === "booking") {
    if (!isWithinWindow(date, window)) {
      return redirectToDates();
    }
    return {
      status: "ok",
      triplet: { appointmentTypeId, date, dateParam, slotId },
    };
  }

  const startsAt = slotStartsAtFromId(slotId);
  if (!startsAt || !slotId.startsWith(`${appointmentTypeId}/`)) {
    return redirectToDates();
  }
  return {
    status: "ok",
    triplet: { appointmentTypeId, date, dateParam, slotId, startsAt },
  };
}
