import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import { listAppointments } from "@/api/gen";
import type { Appointment } from "@/api/gen";
import { timezoneLabel } from "@/lib/booking-dates";

import App from "./App";

// The generated SDK hits the real backend. Mock it so route smoke tests
// stay offline and deterministic.
vi.mock("@/api/gen", () => ({
  listAppointmentTypes: vi.fn(() => Promise.resolve({ data: [], error: null })),
  createAppointmentType: vi.fn(() =>
    Promise.resolve({
      data: {
        id: "type-1",
        name: "Intro call",
        description: "Short call",
        durationMinutes: 30,
      },
      error: null,
    }),
  ),
  listAppointments: vi.fn(() => Promise.resolve({ data: [], error: null })),
  listAvailableDates: vi.fn(() => Promise.resolve({ data: [], error: null })),
  listSlots: vi.fn(() => Promise.resolve({ data: [], error: null })),
}));

const listAppointmentsMock = vi.mocked(listAppointments);

function appointment(overrides: Partial<Appointment> = {}): Appointment {
  return {
    id: "appointment-1",
    appointmentTypeId: "type-1",
    appointmentTypeName: "Консультация",
    createdAt: new Date(2026, 11, 20, 12, 0, 0).toISOString(),
    startsAt: new Date(2026, 11, 22, 17, 0, 0).toISOString(),
    durationMinutes: 30,
    guestName: "Иван Петров",
    guestEmail: "ivan@example.com",
    ...overrides,
  };
}

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  listAppointmentsMock.mockReset();
  listAppointmentsMock.mockResolvedValue({ data: [], error: undefined });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("App routing", () => {
  it('renders the landing page at "/"', () => {
    renderAppAt("/");

    expect(
      screen.getByRole("heading", { name: "Запишитесь на звонок в удобное время" }),
    ).toBeInTheDocument();
  });

  it('renders the appointment types page at "/types"', () => {
    renderAppAt("/types");

    expect(screen.getByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument();
  });

  it('redirects from "/dates" without an appointment type to "/types"', () => {
    renderAppAt("/dates");

    expect(screen.getByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument();
  });

  it('redirects from "/book" without a full booking triplet to "/types"', () => {
    renderAppAt("/book");

    expect(screen.getByRole("heading", { name: "Выберите тип встречи" })).toBeInTheDocument();
  });

  it('renders the admin page at "/admin"', () => {
    renderAppAt("/admin");

    expect(screen.getByRole("heading", { name: "Администрирование" })).toBeInTheDocument();
  });

  it('renders the appointment types admin page at "/admin/types"', async () => {
    renderAppAt("/admin/types");

    expect(screen.getByRole("heading", { name: "Типы встреч" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Создать тип встречи" })).toBeInTheDocument();
    expect(await screen.findByText("Типов встреч пока нет")).toBeInTheDocument();
  });

  it("shows the shared navigation on every route", () => {
    renderAppAt("/dates");

    expect(screen.getByRole("link", { name: "Календарь звонков" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Запись" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Встречи" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Админка" })).toBeInTheDocument();
  });

  it("orders the navigation as Запись, Встречи, Админка", () => {
    renderAppAt("/dates");

    const nav = screen.getByRole("navigation");
    const labels = within(nav)
      .getAllByRole("link")
      .map((link) => link.textContent);
    expect(labels).toEqual(["Запись", "Встречи", "Админка"]);
  });

  it("navigates to the upcoming appointments page via the nav link", async () => {
    const user = userEvent.setup();
    renderAppAt("/");

    await user.click(screen.getByRole("link", { name: "Встречи" }));

    expect(await screen.findByRole("heading", { name: "Предстоящие встречи" })).toBeInTheDocument();
  });

  it("navigates to the appointment types admin page via the nav link", async () => {
    const user = userEvent.setup();
    renderAppAt("/");

    await user.click(screen.getByRole("link", { name: "Админка" }));

    expect(await screen.findByRole("heading", { name: "Типы встреч" })).toBeInTheDocument();
  });

  it("navigates to the booking flow via the landing page CTA", async () => {
    const user = userEvent.setup();
    renderAppAt("/");

    await user.click(screen.getByRole("link", { name: "Записаться на звонок" }));

    expect(
      await screen.findByRole("heading", { name: "Выберите тип встречи" }),
    ).toBeInTheDocument();
  });
});

describe("Upcoming appointments page (/appointments)", () => {
  it("loads only upcoming appointments from the server", async () => {
    renderAppAt("/appointments");

    expect(await screen.findByRole("heading", { name: "Предстоящие встречи" })).toBeInTheDocument();
    expect(listAppointmentsMock).toHaveBeenCalledWith({ query: { upcoming: true } });
  });

  it("renders a chronological table with full appointment details", async () => {
    const later = appointment({
      id: "appointment-later",
      appointmentTypeName: "Разбор",
      startsAt: new Date(2026, 11, 23, 10, 30, 0).toISOString(),
      durationMinutes: 60,
      guestName: "Анна Смирнова",
      guestEmail: "anna@example.com",
    });
    const earlier = appointment();
    listAppointmentsMock.mockResolvedValueOnce({ data: [later, earlier], error: undefined });

    renderAppAt("/appointments");

    expect(await screen.findByRole("heading", { name: "Предстоящие встречи" })).toBeInTheDocument();
    expect(
      screen.getByText(`Только встречи, которые ещё не начались · ${timezoneLabel()}`),
    ).toBeInTheDocument();
    expect(screen.getByText("Предстоящих встреч:")).toHaveTextContent("Предстоящих встреч: 2");

    for (const header of ["Когда", "Тип встречи", "Гость", "Email", "Длительность"]) {
      expect(screen.getByRole("columnheader", { name: header })).toBeInTheDocument();
    }

    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);

    const firstRow = within(rows[0]);
    expect(firstRow.getByText(/17:00\s*[–-]\s*17:30/)).toBeInTheDocument();
    expect(firstRow.getByText("вт, 22 дек.")).toBeInTheDocument();
    expect(firstRow.getByText("Консультация")).toBeInTheDocument();
    expect(firstRow.getByText("Иван Петров")).toBeInTheDocument();
    expect(firstRow.getByText("ivan@example.com")).toBeInTheDocument();
    expect(firstRow.getByText("30 мин")).toBeInTheDocument();

    const secondRow = within(rows[1]);
    expect(secondRow.getByText(/10:30\s*[–-]\s*11:30/)).toBeInTheDocument();
    expect(secondRow.getByText("ср, 23 дек.")).toBeInTheDocument();
    expect(secondRow.getByText("Разбор")).toBeInTheDocument();
    expect(secondRow.getByText("Анна Смирнова")).toBeInTheDocument();
    expect(secondRow.getByText("anna@example.com")).toBeInTheDocument();
    expect(secondRow.getByText("60 мин")).toBeInTheDocument();
  });

  it("shows a loading skeleton while appointments are loading", () => {
    listAppointmentsMock.mockImplementation(() => new Promise<never>(() => {}));

    renderAppAt("/appointments");

    expect(screen.getByLabelText("Загрузка")).toBeInTheDocument();
  });

  it("shows an error state when appointments fail to load", async () => {
    listAppointmentsMock.mockResolvedValueOnce({
      data: undefined,
      error: { message: "boom" },
    });

    renderAppAt("/appointments");

    expect(await screen.findByText("Не удалось загрузить встречи")).toBeInTheDocument();
    expect(screen.getByText("Проверьте, что backend-сервер запущен")).toBeInTheDocument();
  });

  it("shows an empty state when there are no upcoming appointments", async () => {
    renderAppAt("/appointments");

    expect(await screen.findByText("Предстоящих встреч нет")).toBeInTheDocument();
    expect(screen.getByText("Когда гость запишется, встреча появится здесь")).toBeInTheDocument();
  });

  it("refetches the list when the window regains focus", async () => {
    listAppointmentsMock
      .mockResolvedValueOnce({ data: [appointment()], error: undefined })
      .mockResolvedValueOnce({
        data: [
          appointment({
            id: "appointment-2",
            startsAt: new Date(2026, 11, 23, 11, 0, 0).toISOString(),
            guestName: "Новый Гость",
            guestEmail: "new@example.com",
          }),
        ],
        error: undefined,
      });

    renderAppAt("/appointments");
    expect(await screen.findByText("Иван Петров")).toBeInTheDocument();

    act(() => {
      window.dispatchEvent(new Event("focus"));
    });

    expect(await screen.findByText("Новый Гость")).toBeInTheDocument();
    expect(screen.queryByText("Иван Петров")).not.toBeInTheDocument();
    expect(listAppointmentsMock).toHaveBeenCalledTimes(2);
    expect(listAppointmentsMock).toHaveBeenNthCalledWith(2, { query: { upcoming: true } });
  });

  it("refetches periodically so an appointment disappears when it starts", async () => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
    listAppointmentsMock
      .mockResolvedValueOnce({ data: [appointment()], error: undefined })
      .mockResolvedValueOnce({ data: [], error: undefined });

    renderAppAt("/appointments");
    expect(await screen.findByText("Иван Петров")).toBeInTheDocument();
    expect(screen.getByText("Предстоящих встреч:")).toHaveTextContent("Предстоящих встреч: 1");

    act(() => {
      vi.advanceTimersByTime(30_000);
    });

    expect(await screen.findByText("Предстоящих встреч нет")).toBeInTheDocument();
    expect(screen.queryByText("Иван Петров")).not.toBeInTheDocument();
    expect(listAppointmentsMock).toHaveBeenCalledTimes(2);
    expect(listAppointmentsMock).toHaveBeenNthCalledWith(2, { query: { upcoming: true } });
  });
});

describe("Appointment list requests on existing routes", () => {
  it("requests all appointments without a filter on /admin", async () => {
    renderAppAt("/admin");

    expect(screen.getByRole("heading", { name: "Администрирование" })).toBeInTheDocument();
    await waitFor(() => expect(listAppointmentsMock).toHaveBeenCalledTimes(1));
    expect(listAppointmentsMock.mock.calls[0]).toEqual([]);
  });

  it("requests all appointments without a filter on /confirmation", async () => {
    const slotId = encodeURIComponent("type-1/2026-12-22T14:00:00Z");
    renderAppAt(`/confirmation?appointmentTypeId=type-1&date=2026-12-22&slotId=${slotId}`);

    expect(await screen.findByText("Запись не найдена")).toBeInTheDocument();
    await waitFor(() => expect(listAppointmentsMock).toHaveBeenCalledTimes(1));
    expect(listAppointmentsMock.mock.calls[0]).toEqual([]);
  });
});
