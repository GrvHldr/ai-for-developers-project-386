// PROTOTYPE (ticket #20): floating variant switcher.
// Fixed pill at the bottom; cycles variants with arrows (click or keyboard),
// shareable via the ?variant= URL param. Hidden in production builds.
import { useCallback, useEffect } from "react";

const LABELS: Record<string, string> = {
  A: "A · Две колонки, день — сегодня",
  B: "B · Колонки соседних дней",
  C: "C · Календарь сверху, список под ним",
};

const ORDER = ["A", "B", "C"];

export function PrototypeSwitcher({
  current,
  onChange,
}: {
  current: string;
  onChange: (next: string) => void;
}) {
  const cycle = useCallback(
    (direction: number) => {
      const index = ORDER.indexOf(current);
      const next = ORDER[(index + direction + ORDER.length) % ORDER.length];
      onChange(next);
    },
    [current, onChange],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      const el = document.activeElement;
      if (
        el instanceof HTMLInputElement ||
        el instanceof HTMLTextAreaElement ||
        (el instanceof HTMLElement && el.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft") cycle(-1);
      if (event.key === "ArrowRight") cycle(1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [cycle]);

  if (!import.meta.env.DEV) return null;

  return (
    <div className="fixed bottom-4 left-1/2 z-50 -translate-x-1/2">
      <div className="flex items-center gap-1 rounded-full border bg-background p-1 shadow-lg">
        <button
          type="button"
          aria-label="Предыдущий вариант"
          className="rounded-full px-3 py-1 hover:bg-muted"
          onClick={() => cycle(-1)}
        >
          ←
        </button>
        <span className="px-2 text-sm font-medium whitespace-nowrap">
          {LABELS[current] ?? current}
        </span>
        <button
          type="button"
          aria-label="Следующий вариант"
          className="rounded-full px-3 py-1 hover:bg-muted"
          onClick={() => cycle(1)}
        >
          →
        </button>
      </div>
    </div>
  );
}
