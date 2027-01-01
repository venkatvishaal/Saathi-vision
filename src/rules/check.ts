// The sums: what one unit really costs her, what she makes, and the price that fixes a loss. All money is whole paise.
// The formulas are in docs/API.md section 5.
import type { CheckInput, CheckResult, RunCheck } from "@/contracts";

const YEAR_RATE = 0.11; // shown to her as "assumed rate"

export const runCheck: RunCheck = (i: CheckInput): CheckResult => {
  const fixedEachPaise = Math.round(i.monthlyFixedPaise / i.unitsPerMonth);
  const fullCostPaise = i.materialPaise + i.packagingPaise + fixedEachPaise;
  const perUnitPaise = i.pricePaise - fullCostPaise;
  const gap = i.pricePaise - i.materialPaise - i.packagingPaise;
  return {
    fixedEachPaise, fullCostPaise, perUnitPaise,
    monthlyProfitPaise: gap * i.unitsPerMonth - i.monthlyFixedPaise,
    breakEvenUnits: gap > 0 ? Math.ceil(i.monthlyFixedPaise / gap) : null,
    // x 1.25, then up to the next Rs 5 (500 paise), in whole numbers: ceil(cost * 5 / 4 / 500) * 500
    suggestedPricePaise: perUnitPaise < 0 ? Math.ceil((fullCostPaise * 5) / 2000) * 500 : null,
    emiPaise: i.loanPaise === null ? null : emi(i.loanPaise, i.loanMonths),
  };
};

function emi(loanPaise: number, months: number): number {
  const r = YEAR_RATE / 12, grow = (1 + r) ** months;
  return Math.round((loanPaise * r * grow) / (grow - 1));
}
