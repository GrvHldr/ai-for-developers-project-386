import { Link, NavLink, Outlet } from "react-router-dom";

import { cn } from "@/lib/utils";

// Navigation links shared between all pages. "Запись" leads to the first
// step of the booking flow; "Встречи" shows the owner's upcoming
// appointments; the landing page lives behind the logo link.
const links = [
  { to: "/types", label: "Запись" },
  { to: "/appointments", label: "Встречи" },
  { to: "/admin/types", label: "Админка" },
];

// Shared application layout: navigation header and page content.
export function AppLayout() {
  return (
    <div className="min-h-svh bg-background">
      <header className="border-b">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-8 px-4">
          <Link to="/" className="text-sm font-semibold tracking-tight">
            Календарь звонков
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            {links.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                className={({ isActive }) =>
                  cn(
                    "text-muted-foreground transition-colors hover:text-foreground",
                    isActive && "font-medium text-foreground",
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        <Outlet />
      </main>
    </div>
  );
}
