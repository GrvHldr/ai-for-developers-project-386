import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, RouterProvider, createMemoryRouter, useLocation } from "react-router-dom";

import { createBooking, listAppointmentTypes, listAvailableDates, listSlots } from "@/api/gen";
import type { Appointment, AppointmentType, Slot } from "@/api/gen";

import App from "@/App";

vi.mock("@/api/gen", () => ({
  listAppointmentTypes: vi.fn(),
  listAvailableDates: vi.fn(),
  listSlots: vi.fn(),
  createBooking: vi.fn(),
  createAppointmentType: vi.fn(),
  listAppointments: vi.fn(),
}));

const listAppointmentTypesMock = vi.mocked(listAppointmentTypes);
const listSlotsMock = vi.mocked(listSlots);
const createBookingMock = vi.mocked(createBooking);

const NOW = new Date(2026, 11, 21, 10, 0, 0);

const consultation: AppointmentType = {
  id: "type-1",
  name: "Консультация",
  description: "Разбор вашего вопроса с экспертом.",
  durationMinutes: 30,
};

const selectedStart = new Date(2026, 11, 23, 10, 0, 0);
const selectedSlotId = `type-1/${selectedStart.toISOString()}`;
const selectedSlotIdEncoded = encodeURIComponent(selectedSlotId);
const bookingPath = `/book?appointmentTypeId=type-1&date=2026-12-23&slotId=${selectedSlotIdEncoded}`;
const datesPath = "/dates?appointmentTypeId=type-1&date=2026-12-23";

function slot(
  startsAt: Date,
  status: Slot["status"] = "free",
  id = `type-1/${startsAt.toISOString()}`,
): Slot {
  return {
    id,
    appointmentTypeId: "type-1",
    startsAt: startsAt.toISOString(),
    durationMinutes: 30,
    status,
  };
}

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "appointment-1",
    appointmentTypeId: "type-1",
    appointmentTypeName: "Консультация",
    createdAt: NOW.toISOString(),
    startsAt: selectedStart.toISOString(),
    durationMinutes: 30,
    guestName: "Иван Петров",
    guestEmail: "ivan@example.com",
    ...overrides,
  };
}

function LocationObserver() {
  const location = useLocation();
  return (
    <div data-testid="location">
      {location.pathname}
      {location.search}
    </div>
  );
}

function renderAppAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
      <LocationObserver />
    </MemoryRouter>,
  );
}

function renderAppWithHistory(entries: string[]) {
  const router = createMemoryRouter(
    [
      {
        path: "*",
        element: (
          <>
            <App />
            <LocationObserver />
          </>
        ),
      },
    ],
    { initialEntries: entries, initialIndex: entries.length - 1 },
  );
  render(<RouterProvider router={router} />);
  return router;
}

function currentLocation() {
  const raw = screen.getByTestId("location").textContent ?? "";
  const [pathname, search = ""] = raw.split("?");
  return { pathname, params: new URLSearchParams(search) };
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  vi.clearAllMocks();
  vi.mocked(listAvailableDates).mockResolvedValue({ data: [], error: undefined });
  listAppointmentTypesMock.mockResolvedValue({ data: [consultation], error: undefined });
  listSlotsMock.mockResolvedValue({
    data: [slot(selectedStart)],
    error: undefined,
  });
  createBookingMock.mockResolvedValue({ data: appointment(), error: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Booking form (/book)", () => {
  it("redirects to /types when no appointment type is in the URL", () => {
    renderAppAt("/book");

    expect(currentLocation().pathname).toBe("/types");
    expect(screen.getByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument();
    expect(createBookingMock).not.toHaveBeenCalled();
  });

  it.each([
    ["missing date and slot", "/book?appointmentTypeId=type-1"],
    ["missing slot", "/book?appointmentTypeId=type-1&date=2026-12-23"],
    ["past date", `/book?appointmentTypeId=type-1&date=2026-12-20&slotId=${selectedSlotIdEncoded}`],
    [
      "out-of-window date",
      `/book?appointmentTypeId=type-1&date=2027-01-10&slotId=${selectedSlotIdEncoded}`,
    ],
    [
      "malformed date",
      `/book?appointmentTypeId=type-1&date=2026-13-40&slotId=${selectedSlotIdEncoded}`,
    ],
  ])("redirects to the day screen for type in URL on %s", (_label, path) => {
    renderAppAt(path);

    expect(currentLocation().pathname).toBe("/dates");
    expect(currentLocation().params.get("appointmentTypeId")).toBe("type-1");
    expect(currentLocation().params.get("date")).toBeNull();
    expect(createBookingMock).not.toHaveBeenCalled();
  });

  it("restores the summary from the URL triplet and offers change links", async () => {
    renderAppAt(bookingPath);

    expect(await screen.findByRole("heading", { name: "Данные гостя" })).toBeInTheDocument();
    expect(screen.getByText("Консультация · 30 мин")).toBeInTheDocument();
    expect(screen.getByText("Разбор вашего вопроса с экспертом.")).toBeInTheDocument();
    expect(screen.getByText(/23 декабря/)).toBeInTheDocument();
    expect(screen.getByText(/10:00\s*[–-]\s*10:30/)).toBeInTheDocument();

    const changeType = screen.getByRole("link", { name: "изменить тип" });
    expect(changeType).toHaveAttribute("href", "/types");

    const changeDay = screen.getByRole("link", { name: "изменить день и время" });
    const href = changeDay.getAttribute("href") ?? "";
    const [hrefPath, hrefQuery = ""] = href.split("?");
    expect(hrefPath).toBe("/dates");
    const hrefParams = new URLSearchParams(hrefQuery);
    expect(hrefParams.get("appointmentTypeId")).toBe("type-1");
    expect(hrefParams.get("date")).toBe("2026-12-23");

    expect(listSlotsMock).toHaveBeenCalledWith({
      path: { date: "2026-12-23" },
      query: { appointmentTypeId: "type-1" },
    });

    const nameInput = screen.getByLabelText("Имя");
    const emailInput = screen.getByLabelText("Email");
    expect(nameInput).toBeEnabled();
    expect(emailInput).toBeEnabled();
    expect(nameInput).toHaveAttribute("aria-invalid", "false");
    expect(emailInput).toHaveAttribute("aria-invalid", "false");
    expect(screen.getByRole("button", { name: "Записаться" })).toBeEnabled();
  });

  it("validates name and email on blur, shows errors under fields with aria-invalid", async () => {
    const user = userEvent.setup();
    renderAppAt(bookingPath);

    const nameInput = await screen.findByLabelText("Имя");
    const emailInput = screen.getByLabelText("Email");
    const submitButton = screen.getByRole("button", { name: "Записаться" });

    expect(screen.queryByText("Введите имя (минимум 2 символа).")).not.toBeInTheDocument();
    expect(screen.queryByText("Введите email в формате name@example.com.")).not.toBeInTheDocument();

    // Invalid name becomes visible after leaving the field.
    await user.type(nameInput, " Я ");
    await user.tab();
    expect(screen.getByText("Введите имя (минимум 2 символа).")).toBeInTheDocument();
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(submitButton).toBeEnabled();

    // Typing a valid value clears the error without waiting for another blur.
    await user.clear(nameInput);
    await user.type(nameInput, "Иван");
    expect(screen.queryByText("Введите имя (минимум 2 символа).")).not.toBeInTheDocument();
    expect(nameInput).toHaveAttribute("aria-invalid", "false");

    await user.type(emailInput, "not-an-email");
    await user.tab();
    expect(screen.getByText("Введите email в формате name@example.com.")).toBeInTheDocument();
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(submitButton).toBeEnabled();

    await user.clear(emailInput);
    await user.type(emailInput, "ivan@example.com");
    expect(screen.queryByText("Введите email в формате name@example.com.")).not.toBeInTheDocument();
    expect(emailInput).toHaveAttribute("aria-invalid", "false");
  });

  it("shows validation errors on submit attempt without calling the API", async () => {
    const user = userEvent.setup();
    renderAppAt(bookingPath);

    const nameInput = await screen.findByLabelText("Имя");
    const emailInput = screen.getByLabelText("Email");
    const submitButton = screen.getByRole("button", { name: "Записаться" });

    await user.click(submitButton);

    expect(await screen.findByText("Введите имя (минимум 2 символа).")).toBeInTheDocument();
    expect(screen.getByText("Введите email в формате name@example.com.")).toBeInTheDocument();
    expect(nameInput).toHaveAttribute("aria-invalid", "true");
    expect(emailInput).toHaveAttribute("aria-invalid", "true");
    expect(createBookingMock).not.toHaveBeenCalled();
  });

  it("disables the submit button only while submitting and navigates to confirmation on success", async () => {
    const user = userEvent.setup();
    type BookingResult = Awaited<ReturnType<typeof createBooking>>;
    let resolveBooking: (value: BookingResult) => void = () => {};
    createBookingMock.mockImplementation(() => {
      const pending = new Promise<BookingResult>((resolve) => {
        resolveBooking = resolve;
      });
      return pending as unknown as ReturnType<typeof createBooking>;
    });

    renderAppAt(bookingPath);

    await user.type(await screen.findByLabelText("Имя"), "Иван Петров");
    await user.type(screen.getByLabelText("Email"), "ivan@example.com");

    const submitButton = screen.getByRole("button", { name: "Записаться" });
    expect(submitButton).toBeEnabled();

    await user.click(submitButton);

    const pendingButton = screen.getByRole("button", { name: "Записываем…" });
    expect(pendingButton).toBeDisabled();
    expect(createBookingMock).toHaveBeenCalledWith({
      body: {
        slotId: selectedSlotId,
        guestName: "Иван Петров",
        guestEmail: "ivan@example.com",
      },
    });

    resolveBooking({ data: appointment(), error: undefined } as BookingResult);

    await waitFor(() => {
      expect(currentLocation().pathname).toBe("/confirmation");
    });
    const { params } = currentLocation();
    expect(params.get("appointmentTypeId")).toBe("type-1");
    expect(params.get("date")).toBe("2026-12-23");
    expect(params.get("slotId")).toBe(selectedSlotId);
    expect(await screen.findByRole("heading", { name: "Запись подтверждена" })).toBeInTheDocument();
    expect(screen.getByText(/10:00\s*[–-]\s*10:30/)).toBeInTheDocument();
    expect(screen.getByText("Консультация · 30 мин")).toBeInTheDocument();
    expect(screen.getByText("Иван Петров")).toBeInTheDocument();
    expect(screen.getByText("ivan@example.com")).toBeInTheDocument();
  });

  it.each([
    ["taken slot", [slot(selectedStart, "taken")]],
    ["missing slot", [slot(new Date(2026, 11, 23, 10, 30)), slot(new Date(2026, 11, 23, 11, 0))]],
    ["empty day", []],
  ])("renders the inactive form with a way back on loading a %s", async (_label, tiles) => {
    listSlotsMock.mockResolvedValue({ data: tiles, error: undefined });
    renderAppAt(bookingPath);

    expect(await screen.findByText(/выбранное время больше недоступно/i)).toBeInTheDocument();

    expect(screen.getByText("Консультация · 30 мин")).toBeInTheDocument();
    expect(screen.getByText(/23 декабря/)).toBeInTheDocument();

    const nameInput = screen.getByLabelText("Имя");
    const emailInput = screen.getByLabelText("Email");
    expect(nameInput).toBeDisabled();
    expect(emailInput).toBeDisabled();
    expect(nameInput).toHaveValue("");
    expect(emailInput).toHaveValue("");
    expect(screen.queryByRole("button", { name: "Записаться" })).not.toBeInTheDocument();

    const changeSlot = screen.getByRole("link", { name: "Выбрать другой слот" });
    const href = changeSlot.getAttribute("href") ?? "";
    const [hrefPath, hrefQuery = ""] = href.split("?");
    expect(hrefPath).toBe("/dates");
    const hrefParams = new URLSearchParams(hrefQuery);
    expect(hrefParams.get("appointmentTypeId")).toBe("type-1");
    expect(hrefParams.get("date")).toBe("2026-12-23");
    expect(createBookingMock).not.toHaveBeenCalled();
  });

  it("switches to the same inactive state on a 409 conflict and drops the entered draft", async () => {
    const user = userEvent.setup();
    createBookingMock.mockResolvedValue({
      data: undefined,
      error: { code: "slotUnavailable", message: "slot is no longer available" },
    });
    renderAppAt(bookingPath);

    await user.type(await screen.findByLabelText("Имя"), "Иван Петров");
    await user.type(screen.getByLabelText("Email"), "ivan@example.com");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(await screen.findByText(/выбранное время больше недоступно/i)).toBeInTheDocument();

    expect(screen.queryByRole("button", { name: "Записаться" })).not.toBeInTheDocument();
    const nameInput = screen.getByLabelText("Имя");
    const emailInput = screen.getByLabelText("Email");
    expect(nameInput).toBeDisabled();
    expect(emailInput).toBeDisabled();
    expect(nameInput).toHaveValue("");
    expect(emailInput).toHaveValue("");

    const changeSlot = screen.getByRole("link", { name: "Выбрать другой слот" });
    expect(changeSlot).toHaveAttribute("href", datesPath);

    // The draft does not reappear if the guest returns to the active form route.
    expect(createBookingMock).toHaveBeenCalledTimes(1);
  });

  it("navigates back to the day screen with type and day preserved via the summary link", async () => {
    const user = userEvent.setup();
    listSlotsMock.mockImplementation(({ path }) => {
      if (path.date === "2026-12-23") {
        return Promise.resolve({ data: [slot(selectedStart)], error: undefined });
      }
      return Promise.resolve({ data: [], error: undefined });
    });
    renderAppAt(bookingPath);

    const link = await screen.findByRole("link", { name: "изменить день и время" });
    await user.click(link);

    await waitFor(() => {
      expect(currentLocation().pathname).toBe("/dates");
    });
    expect(currentLocation().params.get("appointmentTypeId")).toBe("type-1");
    expect(currentLocation().params.get("date")).toBe("2026-12-23");
  });

  it("returns to the day screen with type and day preserved on browser back", async () => {
    vi.mocked(listAvailableDates).mockResolvedValue({
      data: ["2026-12-21", "2026-12-23"],
      error: undefined,
    });
    listSlotsMock.mockImplementation(({ path }) => {
      if (path.date === "2026-12-23") {
        return Promise.resolve({ data: [slot(selectedStart)], error: undefined });
      }
      return Promise.resolve({ data: [], error: undefined });
    });
    const dayScreenPath = `${datesPath}&slotId=${selectedSlotIdEncoded}`;

    const router = renderAppWithHistory([dayScreenPath, bookingPath]);
    expect(await screen.findByRole("heading", { name: "Данные гостя" })).toBeInTheDocument();

    await act(async () => {
      await router.navigate(-1);
    });

    await waitFor(() => {
      expect(currentLocation().pathname).toBe("/dates");
    });
    expect(currentLocation().params.get("appointmentTypeId")).toBe("type-1");
    expect(currentLocation().params.get("date")).toBe("2026-12-23");
    expect(
      await screen.findByRole("heading", { name: "Выберите день и время" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Консультация · 30 мин/)).toBeInTheDocument();
    expect(screen.getByText(/23 декабря/)).toBeInTheDocument();
    expect(
      await screen.findByRole("button", { name: /10:00 – 10:30.*Свободен/ }),
    ).toBeInTheDocument();
    expect(listSlotsMock).toHaveBeenCalledWith({
      path: { date: "2026-12-23" },
      query: { appointmentTypeId: "type-1" },
    });
  });
});
