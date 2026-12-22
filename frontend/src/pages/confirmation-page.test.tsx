import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";

import { listAppointments, listAppointmentTypes, listSlots } from "@/api/gen";
import type { Appointment, AppointmentType } from "@/api/gen";

import App from "@/App";

vi.mock("@/api/gen", () => ({
  listAppointmentTypes: vi.fn(),
  listAppointments: vi.fn(),
  listSlots: vi.fn(),
  createBooking: vi.fn(),
  createAppointmentType: vi.fn(),
}));

const listAppointmentTypesMock = vi.mocked(listAppointmentTypes);
const listAppointmentsMock = vi.mocked(listAppointments);
const listSlotsMock = vi.mocked(listSlots);

const NOW = new Date(2026, 11, 21, 10, 0, 0);
const selectedStart = new Date(2026, 11, 23, 10, 0, 0);
const selectedStartsAt = selectedStart.toISOString().replace(".000Z", "Z");
const selectedSlotId = `type-1/${selectedStartsAt}`;
const selectedSlotIdEncoded = encodeURIComponent(selectedSlotId);
const confirmationPath = `/confirmation?appointmentTypeId=type-1&date=2026-12-23&slotId=${selectedSlotIdEncoded}`;

const consultation: AppointmentType = {
  id: "type-1",
  name: "Консультация",
  description: "Разбор вашего вопроса с экспертом.",
  durationMinutes: 30,
};

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "appointment-1",
    appointmentTypeId: "type-1",
    appointmentTypeName: "Консультация",
    createdAt: NOW.toISOString(),
    startsAt: selectedStartsAt,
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

function renderAppAt(path: string, state?: unknown) {
  const [pathname, search = ""] = path.split("?");
  const entry = {
    pathname,
    search: search ? `?${search}` : "",
    ...(state === undefined ? {} : { state }),
  };
  return render(
    <MemoryRouter initialEntries={[entry]}>
      <App />
      <LocationObserver />
    </MemoryRouter>,
  );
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
  listAppointmentTypesMock.mockResolvedValue({ data: [consultation], error: undefined });
  listAppointmentsMock.mockResolvedValue({ data: [], error: undefined });
  listSlotsMock.mockResolvedValue({ data: [], error: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Confirmation screen (/confirmation)", () => {
  it("renders the booked appointment receipt from router state after booking", async () => {
    renderAppAt(confirmationPath, { appointment: appointment() });

    expect(await screen.findByRole("heading", { name: "Запись подтверждена" })).toBeInTheDocument();
    expect(screen.getByText(/10:00\s*[–-]\s*10:30/)).toBeInTheDocument();
    expect(screen.getByText(/23 декабря/)).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(Intl.DateTimeFormat().resolvedOptions().timeZone)),
    ).toBeInTheDocument();
    expect(screen.getByText("Консультация · 30 мин")).toBeInTheDocument();
    expect(screen.getByText("Иван Петров")).toBeInTheDocument();
    expect(screen.getByText("ivan@example.com")).toBeInTheDocument();
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("recovers the same receipt on refresh from the URL triplet without calling listSlots", async () => {
    const other = appointment({
      id: "appointment-other",
      startsAt: new Date(2026, 11, 23, 11, 0, 0).toISOString().replace(".000Z", "Z"),
      guestName: "Другой Гость",
      guestEmail: "other@example.com",
    });
    listAppointmentsMock.mockResolvedValue({
      data: [other, appointment()],
      error: undefined,
    });

    renderAppAt(confirmationPath);

    expect(await screen.findByRole("heading", { name: "Запись подтверждена" })).toBeInTheDocument();
    expect(screen.getByText(/10:00\s*[–-]\s*10:30/)).toBeInTheDocument();
    expect(screen.getByText(/23 декабря/)).toBeInTheDocument();
    expect(
      screen.getByText(new RegExp(Intl.DateTimeFormat().resolvedOptions().timeZone)),
    ).toBeInTheDocument();
    expect(screen.getByText("Консультация · 30 мин")).toBeInTheDocument();
    expect(screen.getByText("Иван Петров")).toBeInTheDocument();
    expect(screen.getByText("ivan@example.com")).toBeInTheDocument();
    expect(screen.queryByText("Другой Гость")).not.toBeInTheDocument();
    expect(listAppointmentTypesMock).toHaveBeenCalledTimes(1);
    expect(listAppointmentsMock).toHaveBeenCalledTimes(1);
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("navigates to /types via «Записаться ещё»", async () => {
    const user = userEvent.setup();
    renderAppAt(confirmationPath, { appointment: appointment() });

    const button = await screen.findByRole("link", { name: "Записаться ещё" });
    await user.click(button);

    expect(currentLocation().pathname).toBe("/types");
    expect(
      await screen.findByRole("heading", { name: "Выберите тип встречи" }),
    ).toBeInTheDocument();
  });

  it.each([
    ["no params", "/confirmation", "/types", null],
    [
      "missing appointment type",
      `/confirmation?date=2026-12-23&slotId=${selectedSlotIdEncoded}`,
      "/types",
      null,
    ],
    ["missing date and slot", "/confirmation?appointmentTypeId=type-1", "/dates", "type-1"],
    ["missing slot", "/confirmation?appointmentTypeId=type-1&date=2026-12-23", "/dates", "type-1"],
    [
      "malformed date",
      `/confirmation?appointmentTypeId=type-1&date=2026-13-40&slotId=${selectedSlotIdEncoded}`,
      "/dates",
      "type-1",
    ],
    [
      "malformed slot id",
      `/confirmation?appointmentTypeId=type-1&date=2026-12-23&slotId=${encodeURIComponent("not-a-slot")}`,
      "/dates",
      "type-1",
    ],
    [
      "slot id of another appointment type",
      `/confirmation?appointmentTypeId=type-1&date=2026-12-23&slotId=${encodeURIComponent(`type-2/${selectedStartsAt}`)}`,
      "/dates",
      "type-1",
    ],
  ])(
    "redirects on incomplete or invalid triplet: %s",
    async (_label, path, expectedPath, typeId) => {
      renderAppAt(path);

      expect(currentLocation().pathname).toBe(expectedPath);
      if (typeId) {
        expect(currentLocation().params.get("appointmentTypeId")).toBe(typeId);
      } else {
        expect(currentLocation().params.get("appointmentTypeId")).toBeNull();
      }
      expect(listAppointmentsMock).not.toHaveBeenCalled();

      if (expectedPath === "/types") {
        expect(
          await screen.findByRole("heading", { name: "Выберите тип встречи" }),
        ).toBeInTheDocument();
      }
    },
  );

  it("shows a graceful not-found state when the appointment cannot be recovered", async () => {
    renderAppAt(confirmationPath);

    expect(await screen.findByText("Запись не найдена")).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Запись подтверждена" })).not.toBeInTheDocument();

    const link = screen.getByRole("link", { name: "Записаться ещё" });
    expect(link).toHaveAttribute("href", "/types");
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("shows a graceful error state when the appointment data fails to load", async () => {
    listAppointmentsMock.mockResolvedValue({
      data: undefined,
      error: { message: "boom" },
    });

    renderAppAt(confirmationPath);

    expect(await screen.findByText("Не удалось загрузить данные записи")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Записаться ещё" })).toHaveAttribute("href", "/types");
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("shows not-found when the appointment type from the URL does not exist", async () => {
    listAppointmentTypesMock.mockResolvedValue({ data: [], error: undefined });

    renderAppAt(confirmationPath);

    expect(await screen.findByText("Запись не найдена")).toBeInTheDocument();
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("ignores router state that does not match the URL triplet and recovers from appointments", async () => {
    listAppointmentsMock.mockResolvedValue({ data: [appointment()], error: undefined });

    renderAppAt(confirmationPath, {
      appointment: appointment({
        startsAt: new Date(2026, 11, 23, 11, 0, 0).toISOString().replace(".000Z", "Z"),
        guestName: "Чужой Гость",
        guestEmail: "other@example.com",
      }),
    });

    expect(await screen.findByText("Иван Петров")).toBeInTheDocument();
    expect(screen.getByText("ivan@example.com")).toBeInTheDocument();
    expect(screen.queryByText("Чужой Гость")).not.toBeInTheDocument();
    expect(listAppointmentsMock).toHaveBeenCalledTimes(1);
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("does not promise emails or offer cancellation, rescheduling or ICS", async () => {
    renderAppAt(confirmationPath, { appointment: appointment() });

    await screen.findByRole("heading", { name: "Запись подтверждена" });
    expect(screen.queryByText(/отмен/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/перенес|перенос/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ics/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/письм|на почту|отправ/i)).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /отмен|перен|календар/i })).not.toBeInTheDocument();
  });
});
