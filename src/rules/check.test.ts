import { expect, test } from "vitest";
import type { CheckInput } from "@/contracts";
import { runCheck } from "@/rules";

// The worked example from docs/API.md section 5, in paise.
const meena: CheckInput = { pricePaise: 9000, materialPaise: 7000, packagingPaise: 900, monthlyFixedPaise: 240_000,
  unitsPerMonth: 150, loanPaise: null, loanMonths: 36 };
const check = (change: Partial<CheckInput> = {}) => runCheck({ ...meena, ...change });

test("worked example at Rs 90: she loses Rs 5 a jar and Rs 750 a month", () => {
  expect(check()).toEqual({ fixedEachPaise: 1600, fullCostPaise: 9500, perUnitPaise: -500, monthlyProfitPaise: -75_000,
    breakEvenUnits: 219, suggestedPricePaise: 12_000, emiPaise: null });
});

test("worked example at Rs 120: she makes Rs 3,750 a month", () => {
  expect(check({ pricePaise: 12_000 })).toEqual({ fixedEachPaise: 1600, fullCostPaise: 9500, perUnitPaise: 2500,
    monthlyProfitPaise: 375_000, breakEvenUnits: 59, suggestedPricePaise: null, emiPaise: null });
});

test("a gap of zero: no number of sales breaks even, and she loses the whole fixed cost", () => {
  expect(check({ pricePaise: 7900 })).toMatchObject({ breakEvenUnits: null, perUnitPaise: -1600, monthlyProfitPaise: -240_000 });
});

test("a gap of one paisa still has a break-even", () => {
  expect(check({ pricePaise: 7901 }).breakEvenUnits).toBe(240_000);
});

test("fixed cost each is rounded to the nearest paisa", () => {
  expect(check({ monthlyFixedPaise: 100, unitsPerMonth: 3 }).fixedEachPaise).toBe(33); // 33.33
  expect(check({ monthlyFixedPaise: 200, unitsPerMonth: 3 }).fixedEachPaise).toBe(67); // 66.67
  expect(check({ monthlyFixedPaise: 101, unitsPerMonth: 2 }).fixedEachPaise).toBe(51); // 50.5 goes up
});

test("monthly profit uses the exact fixed cost, not the rounded one", () => {
  // 1,600.07 paise each rounds to 1,600, so one jar shows zero while the month is 10 paise short.
  expect(check({ pricePaise: 9500, monthlyFixedPaise: 240_010 })).toMatchObject({ perUnitPaise: 0, monthlyProfitPaise: -10 });
});

test("a suggested price already on a Rs 5 step stays there, and one paisa more goes to the next step", () => {
  const noFixed = { pricePaise: 5000, packagingPaise: 0, monthlyFixedPaise: 0 };
  expect(check({ ...noFixed, materialPaise: 8000 }).suggestedPricePaise).toBe(10_000); // Rs 80 x 1.25 = Rs 100
  expect(check({ ...noFixed, materialPaise: 8001 }).suggestedPricePaise).toBe(10_500);
});

test("no suggested price when she exactly covers her cost", () => {
  expect(check({ pricePaise: 9500 })).toMatchObject({ perUnitPaise: 0, monthlyProfitPaise: 0, suggestedPricePaise: null });
});

test("EMI: Rs 45,000 over 36 months at 11 percent is Rs 1,473.24; no loan means no EMI", () => {
  expect(check({ loanPaise: 4_500_000 }).emiPaise).toBe(147_324);
  expect(check({ loanPaise: null }).emiPaise).toBeNull();
});
