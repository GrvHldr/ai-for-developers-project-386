// PROTOTYPE (ticket #17): three variants of the /book step — the booking
// form — switchable via ?variant= (A/B/C) on the throwaway
// /prototype/booking-form route. The form's place is settled by #15
// (separate step); this prototype compares its layout, summary placement
// and validation timing. Decision lands in ticket #17.
import { useSearchParams } from "react-router-dom";

import { PrototypeSwitcher } from "@/prototype/booking-form/switcher";
import { VariantA } from "@/prototype/booking-form/variant-a";
import { VariantB } from "@/prototype/booking-form/variant-b";
import { VariantC } from "@/prototype/booking-form/variant-c";

export function BookingFormPrototype() {
  const [params, setParams] = useSearchParams();
  const variant = (params.get("variant") ?? "A").toUpperCase();

  return (
    <section className="relative min-h-[80vh]">
      {variant === "B" && <VariantB />}
      {variant === "C" && <VariantC />}
      {variant !== "B" && variant !== "C" && <VariantA />}
      <PrototypeSwitcher
        current={variant}
        onChange={(next) => setParams({ variant: next }, { replace: true })}
      />
    </section>
  );
}
