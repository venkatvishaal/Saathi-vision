// Written by A for phase A2, to docs/DESIGN.md "Look: a khata". Owner C to review and take over.
import type { AccountView, Lang } from "@/contracts";
import { rupees, t } from "@/text";

/** The ruled account page: costs add down to the full cost, then the price, then the one bold sum. */
export function AccountBook({ account, lang }: { account: AccountView; lang: Lang }) {
  const { input, result, unitName: unit } = account;
  const say = (k: Parameters<typeof t>[1], vars?: Record<string, string | number>) => t(lang, k, { unit, ...vars });
  const loss = result.perUnitPaise < 0;
  const rows: [string, number][] = [
    [say("acc_material"), input.materialPaise],
    [say("acc_packaging"), input.packagingPaise],
    [say("acc_fixed", { monthly: `₹${rupees(input.monthlyFixedPaise)}`, units: input.unitsPerMonth.toLocaleString("en-IN") }), result.fixedEachPaise],
  ];
  return (
    <section aria-label={say("account")} className="rounded border border-rule px-4 py-3 tabular-nums">
      <h2 className="mb-2 font-semibold">{say("account")}</h2>
      <dl>
        {rows.map(([label, paise]) => <Row key={label} label={label} value={`₹${rupees(paise)}`} />)}
        <Row label={say("acc_full", {})} value={`₹${rupees(result.fullCostPaise)}`} top />
        <Row label={say("acc_price")} value={`₹${rupees(input.pricePaise)}`} />
      </dl>
      <div className={`mt-2 border-t-4 border-double border-rule pt-2 text-right ${loss ? "text-cloth" : "text-gain"}`}>
        <p className="text-left">{say(loss ? "acc_loss" : "acc_gain")}</p>
        <p className="text-[48px] leading-tight font-bold">{loss ? "−" : ""}₹{rupees(Math.abs(result.perUnitPaise))}</p>
      </div>
    </section>
  );
}

function Row({ label, value, top }: { label: string; value: string; top?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 border-b border-rule py-1 ${top ? "border-t-2 border-t-ink" : ""}`}>
      <dt>{label}</dt><dd className="text-right">{value}</dd>
    </div>
  );
}
