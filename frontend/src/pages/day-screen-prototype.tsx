// PROTOTYPE (ticket #20): three variants of the /dates screen — day and
// time selection — switchable via ?variant= (A/B/C) on the throwaway
// /prototype/day-screen route. Built on decisions #14 (calendar), #15
// (separate screen), #16 (day availability), #18 (date and slotId in the
// URL). The date and slotId params are real: refresh survives. Decision
// lands in ticket #20.
import { useSearchParams } from "react-router-dom";

import { PrototypeSwitcher } from "@/prototype/day-screen/switcher";
import { VariantA } from "@/prototype/day-screen/variant-a";
import { VariantB } from "@/prototype/day-screen/variant-b";
import { VariantC } from "@/prototype/day-screen/variant-c";

export function DayScreenPrototype() {
  const [params, setParams] = useSearchParams();
  const variant = (params.get("variant") ?? "A").toUpperCase();

  function update(next: Record<string, string>) {
    const merged = new URLSearchParams(params);
    for (const [key, value] of Object.entries(next)) {
      merged.set(key, value);
    }
    setParams(merged, { replace: true });
  }

  return (
    <section className="relative min-h-[80vh]">
      {variant === "B" && <VariantB params={params} setParams={update} />}
      {variant === "C" && <VariantC params={params} setParams={update} />}
      {variant !== "B" && variant !== "C" && <VariantA params={params} setParams={update} />}
      <PrototypeSwitcher
        current={variant}
        onChange={(next) => {
          const fresh = new URLSearchParams();
          fresh.set("variant", next);
          setParams(fresh, { replace: true });
        }}
      />
    </section>
  );
}
