import { expect, test } from "vitest";
import type { CheckInput, HelpKind } from "@/contracts";
import { findCause, runCheck } from "@/rules";

// The worked example: material plus packaging is Rs 79, full cost is Rs 95.
const meena: CheckInput = { pricePaise: 9000, materialPaise: 7000, packagingPaise: 900, monthlyFixedPaise: 240_000,
  unitsPerMonth: 150, loanPaise: null, loanMonths: 36 };
const cause = (change: Partial<CheckInput>, asked: HelpKind | null = null) => {
  const input = { ...meena, ...change };
  return findCause(runCheck(input), input.pricePaise, asked);
};

test("BELOW_MATERIALS: up to and including material plus packaging", () => {
  expect(cause({ pricePaise: 7899 })).toEqual({ code: "BELOW_MATERIALS", kind: "advice", problem: "pricing" });
  expect(cause({ pricePaise: 7900 }).code).toBe("BELOW_MATERIALS");
  expect(cause({ pricePaise: 7901 }).code).toBe("BELOW_COST");
});

test("BELOW_COST: any loss, but not when she exactly covers her cost", () => {
  expect(cause({ pricePaise: 9499 })).toEqual({ code: "BELOW_COST", kind: "advice", problem: "pricing" });
  expect(cause({ pricePaise: 9500 }).code).toBe("THIN_MARGIN");
  expect(cause({ pricePaise: 9501 }).code).toBe("THIN_MARGIN");
});

test("LOAN_TOO_BIG: only when the EMI is over half of the monthly profit", () => {
  // At Rs 120 the gap earns 615,000 paise a month. The EMI is 147,324, so the limit is a profit of 294,648.
  const profit = (paise: number) => cause({ pricePaise: 12_000, monthlyFixedPaise: 615_000 - paise, loanPaise: 4_500_000 });
  expect(profit(294_647)).toEqual({ code: "LOAN_TOO_BIG", kind: "money", problem: "money" });
  expect(profit(294_648).code).toBe("AS_ASKED");
  expect(profit(294_649).code).toBe("AS_ASKED");
});

test("THIN_MARGIN: under 10 percent of the price, not exactly 10", () => {
  const costs90 = { materialPaise: 8100, monthlyFixedPaise: 0 };
  expect(cause({ ...costs90, pricePaise: 9999 })).toEqual({ code: "THIN_MARGIN", kind: "advice", problem: "pricing" });
  expect(cause({ ...costs90, pricePaise: 10_000 }).code).toBe("AS_ASKED");
  expect(cause({ ...costs90, pricePaise: 10_001 }).code).toBe("AS_ASKED");
});

test("no loss per unit is never called a loss", () => {
  expect(cause({ pricePaise: 7900, monthlyFixedPaise: 0 }).code).toBe("THIN_MARGIN"); // price equals materials, no fixed cost
  expect(cause({ pricePaise: 9500, monthlyFixedPaise: 240_010 }).code).toBe("THIN_MARGIN"); // 10 paise short a month, from rounding
  expect(cause({ pricePaise: 0, materialPaise: 0, packagingPaise: 0, monthlyFixedPaise: 0 }).code).toBe("THIN_MARGIN");
});

test("when two rules fit, the first in the table wins", () => {
  expect(cause({ pricePaise: 7000 }, "money").code).toBe("BELOW_MATERIALS"); // also below cost
  expect(cause({}, "money").code).toBe("BELOW_COST"); // she also asked for money
  expect(cause({ pricePaise: 9600, loanPaise: 4_500_000 }).code).toBe("LOAN_TOO_BIG"); // the margin is thin too
  expect(cause({ pricePaise: 9600 }, "money").code).toBe("THIN_MARGIN");
});

test("healthy numbers: what she asked for decides", () => {
  expect(cause({ pricePaise: 12_000 }, "money")).toEqual({ code: "NEEDS_MONEY", kind: "money", problem: "money" });
  expect(cause({ pricePaise: 12_000 }, "licences")).toEqual({ code: "AS_ASKED", kind: "licences", problem: "growth" });
});

test("no numbers at all: what she asked for, or advice", () => {
  expect(findCause(null, null, null)).toEqual({ code: "AS_ASKED", kind: "advice", problem: "growth" });
  expect(findCause(null, null, "marketing")).toEqual({ code: "AS_ASKED", kind: "marketing", problem: "growth" });
  expect(findCause(null, null, "money")).toEqual({ code: "NEEDS_MONEY", kind: "money", problem: "money" });
});

test("without a price, it is worked out from the result", () => {
  expect(findCause(runCheck({ ...meena, pricePaise: 7900 }), null, null).code).toBe("BELOW_MATERIALS");
});
