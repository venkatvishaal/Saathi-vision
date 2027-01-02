// Written by A for phase A2, to docs/DESIGN.md "Look: a khata". Owner C to review and take over.
import type { AccountView, Lang } from "@/contracts";
import { rupees, t } from "@/text";

/** The ruled account page: costs add down to the full cost, then the price, then the one bold sum. */
export function AccountBook({ account, lang, wide = false }: { account: AccountView; lang: Lang; wide?: boolean }) {
  const { input, result, unitName: unit } = account;
  const say = (k: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t(lang, k, { unit, ...vars });
  const loss = result.perUnitPaise < 0;
  const sum = `${loss ? "−" : ""}₹${rupees(Math.abs(result.perUnitPaise))}`;
  // The sum is as large as its digits allow on a 360 px phone.
  const size = sum.length <= 5 ? (wide ? "text-[128px]" : "text-[88px]") : sum.length <= 8 ? (wide ? "text-[80px]" : "text-[56px]") : wide ? "text-[52px]" : "text-[36px]";
  const rows: [string, number][] = [
    [say("acc_material"), input.materialPaise],
    [say("acc_packaging"), input.packagingPaise],
    [say("acc_fixed", { monthly: `₹${rupees(input.monthlyFixedPaise)}`, units: input.unitsPerMonth.toLocaleString("en-IN") }), result.fixedEachPaise],
  ];
  return (
    <section aria-label={say("account")} className="border-y-2 border-ink pt-3 tabular-nums">
      <h2 className="mb-1 text-xl font-semibold print:text-[1em]">{say("account")}</h2>
      <dl>
        {rows.map(([label, paise]) => <Row key={label} label={label} value={`₹${rupees(paise)}`} />)}
        <Row label={say("acc_full", {})} value={`₹${rupees(result.fullCostPaise)}`} top />
        <Row label={say("acc_price")} value={`₹${rupees(input.pricePaise)}`} />
      </dl>
      <div className={`mt-1 border-t-4 border-double border-ink pt-2 text-right ${loss ? "text-cloth" : "text-gain"}`}>
        <p className="text-left text-xl font-semibold print:text-[1em]">{say(loss ? "acc_loss" : "acc_gain")}</p>
        <p className={`${size} py-2 leading-none font-bold print:py-0 print:text-[48px]`}>{sum}</p>
      </div>
    </section>
  );
}

function Row({ label, value, top }: { label: string; value: string; top?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-4 border-b border-rule py-2 print:py-1 ${top ? "border-t-2 border-t-ink font-semibold" : ""}`}>
      <dt>{label}</dt><dd className="text-right text-xl font-medium print:text-[1em]">{value}</dd>
    </div>
  );
}
