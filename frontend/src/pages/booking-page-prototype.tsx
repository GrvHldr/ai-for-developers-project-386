// PROTOTYPE (ticket #15): three variants of the guest booking flow,
// switchable via ?variant= (A/B/C) on the throwaway /prototype/booking-page
// route. Throwaway: compares screen architectures; the decision lands in
// ticket #15, nothing here goes to production.
import { useSearchParams } from "react-router-dom";

import { PrototypeSwitcher } from "@/prototype/booking-page/switcher";
import { VariantA } from "@/prototype/booking-page/variant-a";
import { VariantB } from "@/prototype/booking-page/variant-b";
import { VariantC } from "@/prototype/booking-page/variant-c";

export function BookingPagePrototype() {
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
