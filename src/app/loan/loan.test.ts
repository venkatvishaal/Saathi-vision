import { expect, test } from "vitest";
import { checkSchemes } from "@/rules";
import { udyamPapers } from "@/rules/schemes";
import { readLoan, readMonths } from "./answers";
import { loanTexts, say, type LoanKey } from "./text";

test("Tamil and English have the same keys, none empty, with the same {slots}", () => {
  const { en, ta } = loanTexts;
  expect(Object.keys(ta).sort()).toEqual(Object.keys(en).sort());
  const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const k of Object.keys(en) as LoanKey[]) {
    expect(en[k].trim(), k).not.toBe("");
    expect(ta[k].trim(), k).not.toBe("");
    expect(slots(ta[k]), k).toEqual(slots(en[k]));
  }
});

test("every scheme answer and paper has its words", () => {
  const keys = udyamPapers.map((p) => `paper_${p.code}`);
  for (const loanPaise of [null, 4_500_000, 5_000_001]) for (const field of [null, "food", "farming"] as const)
    for (const hasPan of [null, true, false]) for (const a of checkSchemes({ loanPaise, field, hasPan })) {
      keys.push(`scheme_${a.code}`, `status_${a.status}`, ...a.missing.map((m) => `missing_${m}`));
      if (a.status !== "need_info") keys.push(`why_${a.code}_${a.status}`);
    }
  for (const k of keys) expect(Object.keys(loanTexts.en), k).toContain(k);
});

test("slots are filled", () => {
  expect(say("en", "month_loss", { units: 150, amount: 750 })).toBe("At 150 sales a month, you lose ₹750 a month.");
});

test("a typed loan is whole rupees, with or without commas", () => {
  expect(readLoan("45000")).toBe(4_500_000);
  expect(readLoan(" ₹1,00,000 ")).toBe(10_000_000);
  for (const bad of ["", "0", "-5", "45.5", "lots", "100000001"]) expect(readLoan(bad), bad).toBeNull();
  expect(readLoan("100000000")).toBe(10_000_000_000); // the most the contract allows
});

test("months are 1 to 84", () => {
  expect([readMonths("1"), readMonths("84")]).toEqual([1, 84]);
  for (const bad of ["", "0", "85", "1.5", "x"]) expect(readMonths(bad), bad).toBeNull();
});
