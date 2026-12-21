// PROTOTYPE (ticket #21): three variants of the confirmation screen — what
// the guest sees after a successful booking — switchable via ?variant=
// (A/B/C) on the throwaway /prototype/confirmation route. Constraints from
// the map: no cancel/reschedule, no ICS, no emails — the genre's
// «письмо отправлено» is adapted honestly. Decision lands in ticket #21;
// the glossary term «Экран подтверждения» is added on resolution.
import { useSearchParams } from "react-router-dom";

import { PrototypeSwitcher } from "@/prototype/confirmation/switcher";
import { VariantA } from "@/prototype/confirmation/variant-a";
import { VariantB } from "@/prototype/confirmation/variant-b";
import { VariantC } from "@/prototype/confirmation/variant-c";

export function ConfirmationPrototype() {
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
