// Shared UI for throwaway UI prototypes: a floating bottom-centre bar that
// cycles page variants through a URL search param (?variant=A|B|C), so the
// chosen variant is shareable and reload-stable. Never ships: hidden in
// production builds.
import { useCallback, useEffect } from "react";
import type { ReactNode } from "react";
import { useSearchParams } from "react-router-dom";

export interface PrototypeVariant {
  key: string;
  name: string;
}

interface PrototypeSwitcherProps {
  variants: readonly PrototypeVariant[];
  param?: string;
  children?: ReactNode;
}

export function PrototypeSwitcher({
  variants,
  param = "variant",
  children,
}: PrototypeSwitcherProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get(param);
  const current = variants.find((variant) => variant.key === requested) ?? variants[0];
  const currentIndex = variants.indexOf(current);

  const select = useCallback(
    (key: string) => {
      setSearchParams(
        (previous) => {
          const next = new URLSearchParams(previous);
          next.set(param, key);
          return next;
        },
        { replace: true },
      );
    },
    [param, setSearchParams],
  );

  const step = useCallback(
    (delta: number) => {
      const nextIndex = (currentIndex + delta + variants.length) % variants.length;
      select(variants[nextIndex].key);
    },
    [currentIndex, select, variants],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target instanceof HTMLElement ? event.target : null;
      if (
        target &&
        (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)
      ) {
        return;
      }
      if (event.key === "ArrowLeft") {
        event.preventDefault();
        step(-1);
      } else if (event.key === "ArrowRight") {
        event.preventDefault();
        step(1);
      }
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [step]);

  if (import.meta.env.PROD) {
    return null;
  }

  return (
    <div className="fixed bottom-4 left-1/2 z-50 w-max max-w-[calc(100vw-2rem)] -translate-x-1/2 rounded-2xl bg-foreground px-3 py-2 text-background shadow-lg">
      <div className="flex items-center justify-center gap-1 text-xs">
        <button
          type="button"
          aria-label="Предыдущий вариант"
          className="rounded-md px-2 py-1 hover:bg-background/15"
          onClick={() => step(-1)}
        >
          ←
        </button>
        <span className="px-2 font-medium tabular-nums">
          {current.key} ({current.name})
        </span>
        <button
          type="button"
          aria-label="Следующий вариант"
          className="rounded-md px-2 py-1 hover:bg-background/15"
          onClick={() => step(1)}
        >
          →
        </button>
      </div>
      {children && (
        <div className="mt-1 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 border-t border-background/20 pt-1.5 text-xs">
          {children}
        </div>
      )}
    </div>
  );
}
