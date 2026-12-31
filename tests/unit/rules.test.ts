import { expect, test } from "vitest";
import type { CheckInput, Story } from "@/contracts";
import { findCause, numberInWords, runCheck } from "@/rules";
import { pickStory } from "@/stories";

// The worked example from docs/API.md section 5, in paise.
const meena: CheckInput = { pricePaise: 9000, materialPaise: 7000, packagingPaise: 900, monthlyFixedPaise: 240000,
  unitsPerMonth: 150, loanPaise: null, loanMonths: 36 };

test("worked example: Rs 90 a jar that costs Rs 95", () => {
  expect(runCheck(meena)).toEqual({ fixedEachPaise: 1600, fullCostPaise: 9500, perUnitPaise: -500, monthlyProfitPaise: -75000,
    breakEvenUnits: 219, suggestedPricePaise: 12000, emiPaise: null });
  const fixed = runCheck({ ...meena, pricePaise: 12000 });
  expect([fixed.monthlyProfitPaise, fixed.breakEvenUnits, fixed.suggestedPricePaise]).toEqual([375000, 59, null]);
  expect(runCheck({ ...meena, loanPaise: 4_500_000 }).emiPaise).toBe(147_324); // Rs 1,473.24
});

test("no break-even when the price does not cover material and packaging", () => {
  expect(runCheck({ ...meena, pricePaise: 7900 }).breakEvenUnits).toBeNull();
});

test("findCause: first match wins, in the table order", () => {
  const at = (i: Partial<CheckInput>, asked: "money" | "advice" | "marketing" | null = null) =>
    findCause(runCheck({ ...meena, ...i }), i.pricePaise ?? meena.pricePaise, asked).code;
  expect(at({ pricePaise: 7900 }, "money")).toBe("BELOW_MATERIALS");
  expect(at({}, "money")).toBe("BELOW_COST");
  expect(at({ pricePaise: 12000, loanPaise: 10_000_000 }, "money")).toBe("LOAN_TOO_BIG");
  expect(at({ pricePaise: 8500, monthlyFixedPaise: 0 })).toBe("THIN_MARGIN");
  expect(at({ pricePaise: 12000 }, "money")).toBe("NEEDS_MONEY");
  expect(findCause(runCheck({ ...meena, pricePaise: 12000 }), 12000, "marketing")).toEqual({ code: "AS_ASKED", kind: "marketing", problem: "growth" });
  expect(findCause(null, null, null)).toEqual({ code: "AS_ASKED", kind: "advice", problem: "growth" });
  expect(findCause(null, null, "money").code).toBe("NEEDS_MONEY");
});

test("numbers in words, for reading back", () => {
  expect(numberInWords(90, "en")).toBe("ninety");
  expect(numberInWords(2400, "en")).toBe("two thousand four hundred");
  expect(numberInWords(150000, "en")).toBe("one lakh fifty thousand");
  expect(numberInWords(9.5, "en")).toBe("nine point five");
  expect(numberInWords(90, "ta")).toBe("தொண்ணூறு");
  expect(numberInWords(9, "ta")).toBe("ஒன்பது");
  expect(numberInWords(150, "ta")).toBe("நூற்று ஐம்பது");
  expect(numberInWords(2400, "ta")).toBe("இரண்டாயிரத்து நானூறு");
  expect(numberInWords(45000, "ta")).toBe("நாற்பத்து ஐந்து ஆயிரம்");
});

const story = (id: string, o: Partial<Story>): Story => ({ id, helperId: null, kind: "story", field: "food", problem: "pricing",
  stage: "running", textEn: id, textTa: id, tellerName: null, workedCount: 0, isDemo: true, ...o });

test("pickStory: same field, then other field, then a lesson; ties by count then id; skips never return", () => {
  const all = [story("c", { field: "crafts" }), story("b", {}), story("a", {}), story("l", { kind: "lesson", problem: "customers" }),
    story("x", { problem: "staff", field: "crafts" })];
  const want = { problem: "pricing" as const, field: "food" as const, skipIds: [] as string[] };
  expect(pickStory(all, want)).toEqual({ story: all[2], reason: "same_field" }); // a before b
  expect(pickStory([...all, story("z", { workedCount: 3 })], want)?.story.id).toBe("z");
  expect(pickStory(all, { ...want, skipIds: ["a", "b"] })).toEqual({ story: all[0], reason: "other_field" });
  expect(pickStory(all, { ...want, skipIds: ["a", "b", "c"] })).toEqual({ story: all[3], reason: "lesson" });
  expect(pickStory(all, { ...want, skipIds: ["a", "b", "c", "l"] })).toBeNull();
});
