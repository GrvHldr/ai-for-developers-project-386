import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";

import App from "./App";

// The generated SDK hits the real backend. Mock it so route smoke tests
// stay offline and deterministic; request-level assertions arrive with
// MSW once the booking flow is wired to the API.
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

function renderAppAt(path: string) {
  render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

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
    expect(screen.getByRole("link", { name: "Админка" })).toBeInTheDocument();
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
