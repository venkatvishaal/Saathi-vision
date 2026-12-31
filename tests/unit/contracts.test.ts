import { expect, test } from "vitest";
import { CheckInput, Understood } from "@/contracts";

test("money must be whole paise and at least one unit is sold", () => {
  const ok = { pricePaise: 9000, materialPaise: 7000, packagingPaise: 900, monthlyFixedPaise: 240000, unitsPerMonth: 150, loanPaise: null, loanMonths: 36 };
  expect(CheckInput.safeParse(ok).success).toBe(true);
  expect(CheckInput.safeParse({ ...ok, pricePaise: 90.5 }).success).toBe(false);
  expect(CheckInput.safeParse({ ...ok, unitsPerMonth: 0 }).success).toBe(false);
});

test("an AI reply with an unknown value is refused", () => {
  expect(Understood.safeParse({ intent: "approve_loan" }).success).toBe(false);
});
