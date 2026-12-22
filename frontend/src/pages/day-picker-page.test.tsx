import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";

import { listAppointmentTypes, listAvailableDates, listSlots } from "@/api/gen";
import type { AppointmentType, Slot } from "@/api/gen";
import { addDays, toUrlDate } from "@/lib/booking-dates";

import App from "@/App";

vi.mock("@/api/gen", () => ({
  listAppointmentTypes: vi.fn(),
  listAvailableDates: vi.fn(),
  listSlots: vi.fn(),
  createAppointmentType: vi.fn(),
  listAppointments: vi.fn(),
}));

const listAppointmentTypesMock = vi.mocked(listAppointmentTypes);
const listAvailableDatesMock = vi.mocked(listAvailableDates);
const listSlotsMock = vi.mocked(listSlots);

const NOW = new Date(2026, 11, 21, 10, 0, 0);

function windowDateKeys(): string[] {
  return Array.from({ length: 14 }, (_, index) =>
    toUrlDate(addDays(new Date(2026, 11, 21), index)),
  );
}

const consultation: AppointmentType = {
  id: "type-1",
  name: "Консультация",
  description: "Разбор вашего вопроса с экспертом.",
  durationMinutes: 30,
};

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
  listAvailableDatesMock.mockResolvedValue({ data: windowDateKeys(), error: undefined });
  listSlotsMock.mockResolvedValue({ data: [], error: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("Day screen (/dates)", () => {
  it("redirects to /types when appointmentTypeId is missing", () => {
    renderAppAt("/dates");

    expect(screen.getByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument();
    expect(currentLocation().pathname).toBe("/types");
    expect(listAvailableDatesMock).not.toHaveBeenCalled();
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("defaults to today when today has tiles and shows the full day tiling with statuses", async () => {
    const tiles = [
      slot(new Date(2026, 11, 21, 10, 0)),
      slot(new Date(2026, 11, 21, 10, 30), "taken"),
    ];
    listSlotsMock.mockResolvedValue({ data: tiles, error: undefined });

    renderAppAt("/dates?appointmentTypeId=type-1");

    expect(screen.getByRole("heading", { name: "Выберите день и время" })).toBeInTheDocument();
    expect(await screen.findByText("Статус слотов")).toBeInTheDocument();
    expect(screen.getByText(/Консультация · 30 мин/)).toBeInTheDocument();
    expect(screen.getByText(/декабрь 2026/i)).toBeInTheDocument();
    expect(screen.getByText(/Таймзона:/)).toBeInTheDocument();

    const freeTile = await screen.findByRole("button", {
      name: /10:00 – 10:30.*Свободен/,
    });
    expect(freeTile).toBeEnabled();
    expect(screen.getByRole("button", { name: /10:30 – 11:00.*Занят/ })).toBeDisabled();
    expect(listAvailableDatesMock).toHaveBeenCalledTimes(1);
    expect(listAvailableDatesMock).toHaveBeenCalledWith({
      query: {
        from: "2026-12-21",
        to: "2027-01-03",
        appointmentTypeId: "type-1",
      },
    });
    expect(listSlotsMock).toHaveBeenCalledTimes(1);
    expect(listSlotsMock).toHaveBeenCalledWith({
      path: { date: "2026-12-21" },
      query: { appointmentTypeId: "type-1" },
    });
    expect(currentLocation().params.get("date")).toBeNull();
  });

  it("keeps date and slot in the URL and navigates to /book with the full triplet", async () => {
    const user = userEvent.setup();
    listSlotsMock.mockImplementation(({ path }) => {
      if (path.date === "2026-12-21") {
        return Promise.resolve({
          data: [slot(new Date(2026, 11, 21, 10, 0))],
          error: undefined,
        });
      }
      if (path.date === "2026-12-23") {
        return Promise.resolve({
          data: [slot(new Date(2026, 11, 23, 10, 0))],
          error: undefined,
        });
      }
      return Promise.resolve({ data: [], error: undefined });
    });

    renderAppAt("/dates?appointmentTypeId=type-1");
    await screen.findByRole("button", { name: /10:00 – 10:30.*Свободен/ });

    await user.click(screen.getByRole("button", { name: /23 декабря/ }));

    await waitFor(() => {
      expect(currentLocation().params.get("date")).toBe("2026-12-23");
    });
    await screen.findByRole("button", { name: /10:00 – 10:30.*Свободен/ });

    const pickedSlotId = `type-1/${new Date(2026, 11, 23, 10, 0).toISOString()}`;
    await user.click(screen.getByRole("button", { name: /10:00 – 10:30.*Свободен/ }));

    expect(currentLocation().pathname).toBe("/dates");
    expect(currentLocation().params.get("appointmentTypeId")).toBe("type-1");
    expect(currentLocation().params.get("date")).toBe("2026-12-23");
    expect(currentLocation().params.get("slotId")).toBe(pickedSlotId);

    // A repeated click on the selected slot keeps the selection.
    await user.click(await screen.findByRole("button", { name: /10:00 – 10:30.*Свободен/ }));
    expect(currentLocation().params.get("slotId")).toBe(pickedSlotId);

    const continueLink = await screen.findByRole("link", { name: "Продолжить" });
    const href = continueLink.getAttribute("href") ?? "";
    const [hrefPath, hrefQuery = ""] = href.split("?");
    expect(hrefPath).toBe("/book");
    const hrefParams = new URLSearchParams(hrefQuery);
    expect(hrefParams.get("appointmentTypeId")).toBe("type-1");
    expect(hrefParams.get("date")).toBe("2026-12-23");
    expect(hrefParams.get("slotId")).toBe(pickedSlotId);

    await user.click(continueLink);

    expect(currentLocation().pathname).toBe("/book");
    expect(currentLocation().params.get("appointmentTypeId")).toBe("type-1");
    expect(currentLocation().params.get("date")).toBe("2026-12-23");
    expect(currentLocation().params.get("slotId")).toBe(pickedSlotId);
    expect(screen.getByRole("heading", { name: "Данные гостя" })).toBeInTheDocument();
  });

  it("clears slotId when the day changes", async () => {
    const user = userEvent.setup();
    const slot23 = slot(new Date(2026, 11, 23, 10, 0));
    listSlotsMock.mockImplementation(({ path }) => {
      if (path.date === "2026-12-23") {
        return Promise.resolve({ data: [slot23], error: undefined });
      }
      if (path.date === "2026-12-24") {
        return Promise.resolve({
          data: [slot(new Date(2026, 11, 24, 10, 0))],
          error: undefined,
        });
      }
      return Promise.resolve({ data: [], error: undefined });
    });

    renderAppAt(
      `/dates?appointmentTypeId=type-1&date=2026-12-23&slotId=${encodeURIComponent(slot23.id)}`,
    );

    expect(await screen.findByRole("link", { name: "Продолжить" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /24 декабря/ }));

    await waitFor(() => {
      expect(currentLocation().params.get("date")).toBe("2026-12-24");
    });
    expect(currentLocation().params.get("slotId")).toBeNull();
    await waitFor(() => {
      expect(screen.queryByRole("link", { name: "Продолжить" })).not.toBeInTheDocument();
    });
  });

  it("restores the selected day and slot from the URL on reload", async () => {
    const slot23 = slot(new Date(2026, 11, 23, 10, 0));
    listSlotsMock.mockResolvedValue({ data: [slot23], error: undefined });

    renderAppAt(
      `/dates?appointmentTypeId=type-1&date=2026-12-23&slotId=${encodeURIComponent(slot23.id)}`,
    );

    expect(await screen.findByRole("link", { name: "Продолжить" })).toBeInTheDocument();
    expect(listSlotsMock).toHaveBeenCalledWith({
      path: { date: "2026-12-23" },
      query: { appointmentTypeId: "type-1" },
    });
  });

  it.each([
    ["past date", "2026-12-20"],
    ["date after the window", "2027-01-04"],
    ["malformed date", "2026-13-40"],
  ])("ignores a %s from the URL on load", async (_label, date) => {
    listSlotsMock.mockResolvedValue({
      data: [slot(new Date(2026, 11, 21, 10, 0))],
      error: undefined,
    });

    renderAppAt(
      `/dates?appointmentTypeId=type-1&date=${date}&slotId=${encodeURIComponent("stale-slot")}`,
    );

    expect(
      await screen.findByRole("button", { name: /10:00 – 10:30.*Свободен/ }),
    ).toBeInTheDocument();
    expect(listSlotsMock).toHaveBeenCalledWith({
      path: { date: "2026-12-21" },
      query: { appointmentTypeId: "type-1" },
    });
    expect(screen.queryByRole("link", { name: "Продолжить" })).not.toBeInTheDocument();
  });

  it("falls back to the first available day when today has no free slots", async () => {
    const user = userEvent.setup();
    listAvailableDatesMock.mockResolvedValue({
      data: ["2026-12-24", "2026-12-23"],
      error: undefined,
    });
    const slot23 = slot(new Date(2026, 11, 23, 10, 0));
    listSlotsMock.mockImplementation(({ path }) => {
      if (path.date === "2026-12-23") {
        return Promise.resolve({ data: [slot23], error: undefined });
      }
      return Promise.resolve({ data: [], error: undefined });
    });

    renderAppAt("/dates?appointmentTypeId=type-1");

    expect(
      await screen.findByRole("button", { name: /10:00 – 10:30.*Свободен/ }),
    ).toBeInTheDocument();
    expect(listSlotsMock).toHaveBeenCalledTimes(1);
    expect(listSlotsMock).toHaveBeenCalledWith({
      path: { date: "2026-12-23" },
      query: { appointmentTypeId: "type-1" },
    });
    expect(currentLocation().params.get("date")).toBeNull();

    await user.click(screen.getByRole("button", { name: /10:00 – 10:30.*Свободен/ }));
    expect(currentLocation().params.get("date")).toBe("2026-12-23");
    expect(currentLocation().params.get("slotId")).toBe(slot23.id);
  });

  it("blocks days without free slots while keeping them visible in the calendar", async () => {
    listAvailableDatesMock.mockResolvedValue({
      data: ["2026-12-21", "2026-12-23"],
      error: undefined,
    });

    renderAppAt("/dates?appointmentTypeId=type-1");

    await screen.findByText("Статус слотов");
    expect(screen.getByText(/декабрь 2026/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /22 декабря/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /21 декабря/ })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: /23 декабря/ })).not.toBeDisabled();
  });

  it("shows an empty state when no day in the window has free slots", async () => {
    listAvailableDatesMock.mockResolvedValue({ data: [], error: undefined });

    renderAppAt("/dates?appointmentTypeId=type-1");

    await screen.findByText(/В ближайшие две недели свободных дней нет/i);
    expect(screen.getByText(/В ближайшие две недели свободных дней нет/i)).toBeInTheDocument();
    expect(listSlotsMock).not.toHaveBeenCalled();
  });

  it("loads availability with one request on mount and when the appointment type changes", async () => {
    const user = userEvent.setup();
    const intro: AppointmentType = {
      id: "type-2",
      name: "Знакомство",
      description: "Короткий звонок.",
      durationMinutes: 15,
    };
    listAppointmentTypesMock.mockResolvedValue({
      data: [consultation, intro],
      error: undefined,
    });

    renderAppAt("/types");

    const typeLinks = await screen.findAllByRole("link", { name: "Выбрать время" });
    await user.click(typeLinks[0]);

    await screen.findByText("Статус слотов");
    expect(screen.getByText(/декабрь 2026/i)).toBeInTheDocument();
    expect(listAvailableDatesMock).toHaveBeenCalledTimes(1);
    expect(listAvailableDatesMock).toHaveBeenCalledWith({
      query: {
        from: "2026-12-21",
        to: "2027-01-03",
        appointmentTypeId: "type-1",
      },
    });

    await user.click(screen.getByRole("link", { name: "Запись" }));
    const nextTypeLinks = await screen.findAllByRole("link", { name: "Выбрать время" });
    await user.click(nextTypeLinks[1]);

    await screen.findByText("Статус слотов");
    expect(screen.getByText(/декабрь 2026/i)).toBeInTheDocument();
    expect(listAvailableDatesMock).toHaveBeenCalledTimes(2);
    expect(listAvailableDatesMock).toHaveBeenLastCalledWith({
      query: {
        from: "2026-12-21",
        to: "2027-01-03",
        appointmentTypeId: "type-2",
      },
    });
  });

  it("refreshes the booking window when the local day changes while the page stays open", async () => {
    renderAppAt("/dates?appointmentTypeId=type-1");
    await screen.findByText("Статус слотов");
    expect(listAvailableDatesMock).toHaveBeenCalledWith({
      query: {
        from: "2026-12-21",
        to: "2027-01-03",
        appointmentTypeId: "type-1",
      },
    });

    vi.setSystemTime(new Date(2026, 11, 22, 10, 0, 0));
    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

    await waitFor(() => {
      expect(listAvailableDatesMock).toHaveBeenLastCalledWith({
        query: {
          from: "2026-12-22",
          to: "2027-01-04",
          appointmentTypeId: "type-1",
        },
      });
    });
  });

  it("disables past and out-of-window days and restricts month navigation to the window", async () => {
    const user = userEvent.setup();
    renderAppAt("/dates?appointmentTypeId=type-1");

    await screen.findByText("Статус слотов");
    expect(screen.getByText(/декабрь 2026/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /20 декабря/ })).toBeDisabled();
    expect(screen.getByRole("button", { name: /21 декабря/ })).not.toBeDisabled();

    // Previous month is blocked by startMonth.
    await user.click(screen.getByRole("button", { name: /предыдущему месяцу/ }));
    expect(screen.getByText(/декабрь 2026/i)).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /следующему месяцу/ }));
    expect(await screen.findByText(/январь 2027/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: / 3 января/ })).not.toBeDisabled();
    expect(screen.getByRole("button", { name: / 4 января/ })).toBeDisabled();

    // Next month is blocked by endMonth.
    await user.click(screen.getByRole("button", { name: /следующему месяцу/ }));
    expect(screen.getByText(/январь 2027/i)).toBeInTheDocument();

    // Month navigation does not change the URL.
    expect(currentLocation().params.get("date")).toBeNull();
  });
});
