// PROTOTYPE — throwaway helper for the /prototype/appointments page.
// Seeds the in-memory backend with sample appointment types and upcoming
// appointments so the three variants can be judged against real density.
// Usage (with `make dev` running): node frontend/prototype-seed.mjs
// The backend keeps state in memory, so restart it to get a clean slate.

const BASE = process.env.PROTOTYPE_API_BASE ?? "http://localhost:8080/api";

async function api(path, init) {
  const response = await fetch(`${BASE}${path}`, {
    headers: { "Content-Type": "application/json" },
    ...init,
  });
  if (!response.ok) {
    throw new Error(
      `${init?.method ?? "GET"} ${path} -> ${response.status}: ${await response.text()}`,
    );
  }
  return response.json();
}

function pad(value) {
  return String(value).padStart(2, "0");
}

function localDate(offsetDays) {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function localTime(startsAt) {
  const date = new Date(startsAt);
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

async function createType(name, description, durationMinutes) {
  return api("/appointment-types", {
    method: "POST",
    body: JSON.stringify({ name, description, durationMinutes }),
  });
}

async function createBooking(slotId, guestName, guestEmail) {
  return api("/bookings", {
    method: "POST",
    body: JSON.stringify({ slotId, guestName, guestEmail }),
  });
}

async function book(dayOffset, type, time, guestName, guestEmail) {
  const date = localDate(dayOffset);
  const slots = await api(`/dates/${date}/slots?appointmentTypeId=${type.id}`);
  const slot = slots.find(
    (candidate) => candidate.status === "free" && localTime(candidate.startsAt) === time,
  );
  if (!slot) {
    console.warn(`skip ${guestName}: no free slot on ${date} at ${time}`);
    return null;
  }
  const appointment = await createBooking(slot.id, guestName, guestEmail);
  console.log(`${date} ${localTime(appointment.startsAt)} ${type.name} — ${guestName}`);
  return appointment;
}

const intro = await createType(
  "Знакомство",
  "Короткий разговор, чтобы понять задачу и договориться о следующем шаге.",
  30,
);
const consult = await createType("Консультация", "Подробный разбор вопроса с рекомендациями.", 60);
const deepDive = await createType(
  "Глубокий разбор",
  "Большой разговор с разбором нескольких вопросов.",
  90,
);

// Today: the last free slots of the working day, so the "a meeting stops
// being upcoming while the page is open" behaviour can be observed live.
const todaySlots = await api(`/dates/${localDate(0)}/slots?appointmentTypeId=${intro.id}`);
const todayFree = todaySlots.filter((slot) => slot.status === "free").slice(-2);
const todayGuests = [
  ["Анна Смирнова", "anna.smirnova@example.com"],
  ["Игорь Волков", "i.volkov@example.com"],
];
for (const [index, slot] of todayFree.entries()) {
  const [guestName, guestEmail] = todayGuests[index] ?? todayGuests[todayGuests.length - 1];
  const appointment = await createBooking(slot.id, guestName, guestEmail);
  console.log(`${localDate(0)} ${localTime(appointment.startsAt)} ${intro.name} — ${guestName}`);
}

await book(1, consult, "10:00", "Мария Ковалёва", "maria.kovaleva@example.com");
await book(1, intro, "11:30", "Дмитрий Орлов", "d.orlov@example.com");
await book(1, deepDive, "13:30", "Екатерина Новикова", "kate.novikova@example.com");
await book(2, consult, "11:00", "Сергей Лебедев", "s.lebedev@example.com");
await book(2, intro, "15:00", "Ольга Морозова", "olga.morozova@example.com");

console.log("Готово. Открой http://localhost:5173/prototype/appointments");
