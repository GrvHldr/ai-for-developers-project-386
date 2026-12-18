import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { BookingPage } from "./booking-page";

describe("BookingPage", () => {
  it("renders the booking form", () => {
    render(<BookingPage />);

    expect(screen.getByRole("heading", { name: "Запись на звонок" })).toBeInTheDocument();
    expect(screen.getByLabelText("Имя")).toBeInTheDocument();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Записаться" })).toBeInTheDocument();
  });

  it("requires name and email", () => {
    render(<BookingPage />);

    expect(screen.getByLabelText("Имя")).toBeRequired();
    expect(screen.getByLabelText("Email")).toBeRequired();
    expect(screen.getByLabelText("Email")).toHaveAttribute("type", "email");
  });

  it("updates field values while typing", async () => {
    const user = userEvent.setup();
    render(<BookingPage />);

    await user.type(screen.getByLabelText("Имя"), "Иван");
    await user.type(screen.getByLabelText("Email"), "ivan@example.com");

    expect(screen.getByLabelText("Имя")).toHaveValue("Иван");
    expect(screen.getByLabelText("Email")).toHaveValue("ivan@example.com");
  });

  // Documents the placeholder behavior: submitting keeps the entered
  // values. Replace with real submission assertions (MSW-mocked request,
  // navigation or success message) once the booking request is wired
  // to the generated SDK.
  it("keeps the entered values after submitting", async () => {
    const user = userEvent.setup();
    render(<BookingPage />);

    await user.type(screen.getByLabelText("Имя"), "Иван");
    await user.type(screen.getByLabelText("Email"), "ivan@example.com");
    await user.click(screen.getByRole("button", { name: "Записаться" }));

    expect(screen.getByLabelText("Имя")).toHaveValue("Иван");
    expect(screen.getByLabelText("Email")).toHaveValue("ivan@example.com");
  });
});
