import { expect, test } from "vitest";
import { en } from "@/text/en";
import { ta } from "@/text/ta";
import { isTextKey, t } from "@/text";

test("Tamil and English have the same keys, none empty, with the same {slots}", () => {
  expect(Object.keys(ta).sort()).toEqual(Object.keys(en).sort());
  const slots = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
  for (const k of Object.keys(en) as (keyof typeof en)[]) {
    expect(en[k].trim(), k).not.toBe("");
    expect(ta[k].trim(), k).not.toBe("");
    expect(slots(ta[k]), k).toEqual(slots(en[k]));
  }
});

test("Saathi's spoken lines stay under 40 words", () => {
  for (const k of ["hello", "ask_field", "check_field", "pick_field", "ask_place", "ask_numbers", "not_clear", "please_type"] as const)
    expect(en[k].split(/\s+/).length, k).toBeLessThanOrEqual(40);
});

test("slots are filled, and a slot holding a key is said in her language", () => {
  expect(t("ta", "check_field", { field: "field_food" })).toBe("சொன்னதற்கு நன்றி. உங்கள் தொழில் உணவு தானா?");
  expect(t("en", "seconds_left", { n: 9 })).toBe("9 seconds left");
  expect(isTextKey("toString")).toBe(false);
});
