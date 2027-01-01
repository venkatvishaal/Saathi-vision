// The cause: turns the sums and what she asked for into one cause. The table is in docs/API.md section 5.
import type { FindCause } from "@/contracts";

/** First match wins. For AS_ASKED the caller swaps in the problem the AI form named, if any. */
export const findCause: FindCause = (result, pricePaise, askedFor) => {
  if (result) {
    const price = pricePaise ?? result.perUnitPaise + result.fullCostPaise;
    // Both loss causes need a real loss on each unit, so she never hears "you lose 0 rupees".
    // Any loss per unit also means a loss per month. The reverse can fail by a few paise, when fixed cost each rounds down.
    const losing = result.perUnitPaise < 0;
    if (losing && price <= result.fullCostPaise - result.fixedEachPaise) return { code: "BELOW_MATERIALS", kind: "advice", problem: "pricing" };
    if (losing) return { code: "BELOW_COST", kind: "advice", problem: "pricing" };
    if (result.emiPaise !== null && result.emiPaise * 2 > result.monthlyProfitPaise) return { code: "LOAN_TOO_BIG", kind: "money", problem: "money" };
    if (result.perUnitPaise === 0 || result.perUnitPaise * 10 < price) return { code: "THIN_MARGIN", kind: "advice", problem: "pricing" };
  }
  if (askedFor === "money") return { code: "NEEDS_MONEY", kind: "money", problem: "money" };
  return { code: "AS_ASKED", kind: askedFor ?? "advice", problem: "growth" };
};
