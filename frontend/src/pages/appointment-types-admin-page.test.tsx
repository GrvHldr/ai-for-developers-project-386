import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { createAppointmentType, listAppointmentTypes } from "@/api/gen";
import type { AppointmentType } from "@/api/gen";

import { AppointmentTypesAdminPage } from "./appointment-types-admin-page";

vi.mock("@/api/gen", () => ({
  listAppointmentTypes: vi.fn(),
  createAppointmentType: vi.fn(),
}));

const listAppointmentTypesMock = vi.mocked(listAppointmentTypes);
const createAppointmentTypeMock = vi.mocked(createAppointmentType);

function appointmentType(overrides: Partial<AppointmentType> = {}): AppointmentType {
  return {
    id: "type-1",
    name: "Intro call",
    description: "A short introduction call",
    durationMinutes: 30,
    ...overrides,
  };
}

function mockList(data: AppointmentType[]) {
  listAppointmentTypesMock.mockResolvedValueOnce({ data, error: undefined });
}

beforeEach(() => {
  vi.clearAllMocks();
  listAppointmentTypesMock.mockResolvedValue({ data: [], error: undefined });
});

describe("AppointmentTypesAdminPage", () => {
  it("renders the heading and the creation form", async () => {
    render(<AppointmentTypesAdminPage />);

    expect(screen.getByRole("heading", { name: "Типы встреч" })).toBeInTheDocument();
    expect(screen.getByLabelText("Название")).toBeInTheDocument();
    expect(screen.getByLabelText("Описание")).toBeInTheDocument();
    expect(screen.getByLabelText("Длительность (минут)")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Создать тип встречи" })).toBeInTheDocument();
    expect(await screen.findByText("Типов встреч пока нет")).toBeInTheDocument();
  });

  it("lists appointment types loaded from the API", async () => {
    mockList([
      appointmentType({ id: "type-1", name: "Intro call", durationMinutes: 30 }),
      appointmentType({
        id: "type-2",
        name: "Deep dive",
        description: "Long technical call",
        durationMinutes: 60,
      }),
    ]);

    render(<AppointmentTypesAdminPage />);

    expect(await screen.findByText("Intro call")).toBeInTheDocument();
    expect(screen.getByText("Deep dive")).toBeInTheDocument();
    expect(screen.getByText("Длительность: 30 минут")).toBeInTheDocument();
    expect(screen.getByText("Длительность: 60 минут")).toBeInTheDocument();
  });

  it("submits the form, refreshes the list and clears the fields", async () => {
    const user = userEvent.setup();
    const created = appointmentType({
      id: "type-3",
      name: "Sync",
      description: "Weekly sync",
      durationMinutes: 45,
    });
    listAppointmentTypesMock
      .mockResolvedValueOnce({ data: [], error: undefined })
      .mockResolvedValueOnce({ data: [created], error: undefined });
    createAppointmentTypeMock.mockResolvedValueOnce({ data: created, error: undefined });

    render(<AppointmentTypesAdminPage />);
    await screen.findByText("Типов встреч пока нет");

    await user.type(screen.getByLabelText("Название"), "Sync");
    await user.type(screen.getByLabelText("Описание"), "Weekly sync");
    await user.type(screen.getByLabelText("Длительность (минут)"), "45");
    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    await waitFor(() => {
      expect(createAppointmentTypeMock).toHaveBeenCalledWith({
        body: {
          name: "Sync",
          description: "Weekly sync",
          durationMinutes: 45,
        },
      });
    });

    expect(await screen.findByText("Sync")).toBeInTheDocument();
    expect(screen.getByText("Weekly sync")).toBeInTheDocument();
    expect(screen.getByText("Длительность: 45 минут")).toBeInTheDocument();
    expect(listAppointmentTypesMock).toHaveBeenCalledTimes(2);
    expect(screen.getByLabelText("Название")).toHaveValue("");
    expect(screen.getByLabelText("Описание")).toHaveValue("");
    expect(screen.getByLabelText("Длительность (минут)")).toHaveValue(null);
  });

  it("shows the backend validation message when creation is rejected", async () => {
    const user = userEvent.setup();
    createAppointmentTypeMock.mockResolvedValueOnce({
      data: undefined,
      error: {
        message: "durationMinutes must be less than the working day length of 540 minutes",
      },
    });

    render(<AppointmentTypesAdminPage />);
    await screen.findByText("Типов встреч пока нет");

    await user.type(screen.getByLabelText("Название"), "Too long");
    await user.type(screen.getByLabelText("Описание"), "Does not fit");
    await user.type(screen.getByLabelText("Длительность (минут)"), "540");
    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "durationMinutes must be less than the working day length of 540 minutes",
    );
    expect(screen.getByText("Типов встреч пока нет")).toBeInTheDocument();
    expect(listAppointmentTypesMock).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Название")).toHaveValue("Too long");
    expect(screen.getByLabelText("Описание")).toHaveValue("Does not fit");
    expect(screen.getByLabelText("Длительность (минут)")).toHaveValue(540);
  });

  it("shows a fallback error message when the request fails", async () => {
    const user = userEvent.setup();
    createAppointmentTypeMock.mockResolvedValueOnce({
      data: undefined,
      error: { message: "" },
    });

    render(<AppointmentTypesAdminPage />);
    await screen.findByText("Типов встреч пока нет");

    await user.click(screen.getByRole("button", { name: "Создать тип встречи" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось создать тип встречи");
  });

  it("shows an error when the list cannot be loaded", async () => {
    listAppointmentTypesMock.mockReset();
    listAppointmentTypesMock.mockResolvedValueOnce({
      data: undefined,
      error: "network error" as never,
    });

    render(<AppointmentTypesAdminPage />);

    expect(await screen.findByText("Не удалось загрузить типы встреч")).toBeInTheDocument();
  });
});
