import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { CheckSchemes } from "@/contracts";
import { checkSchemes } from "@/rules";
import { facts, quoteFor, udyamPapers } from "./schemes";

type Known = Parameters<CheckSchemes>[0];
const pickles: Known = { loanPaise: 4_500_000, field: "food", hasPan: true };
const shishu = (change: Partial<Known> = {}) => checkSchemes({ ...pickles, ...change })[0]!;
const udyam = (hasPan: boolean | null) => checkSchemes({ ...pickles, hasPan })[1]!;
const read = (file: string) => readFileSync(new URL(`./sources/${file}`, import.meta.url), "utf8");

test("Shishu: likely up to and including Rs 50,000, no from one paisa more", () => {
  expect(shishu({ loanPaise: 4_999_999 })).toMatchObject({ code: "mudra_shishu", status: "likely", missing: [] });
  expect(shishu({ loanPaise: 5_000_000 }).status).toBe("likely");
  expect(shishu({ loanPaise: 5_000_001 })).toMatchObject({ status: "no", missing: [] });
});

test("Shishu: asks for the loan and the field when they are not known", () => {
  expect(shishu({ loanPaise: null, field: null })).toMatchObject({ status: "need_info", missing: ["loanPaise", "field"] });
  expect(shishu({ loanPaise: null })).toMatchObject({ status: "need_info", missing: ["loanPaise"] });
  expect(shishu({ loanPaise: 0 })).toMatchObject({ status: "need_info", missing: ["loanPaise"] });
  expect(shishu({ field: null })).toMatchObject({ status: "need_info", missing: ["field"] });
});

test("Shishu: farming needs one more fact, because only allied work counts", () => {
  expect(shishu({ field: "farming" })).toMatchObject({ status: "need_info", missing: ["alliedWork"], page: "page 2" });
  expect(shishu({ field: "farming", loanPaise: null }).missing).toEqual(["loanPaise", "alliedWork"]);
});

test("Shishu: a loan over the limit is a no, whatever else is unknown", () => {
  expect(shishu({ loanPaise: 5_000_001, field: null }).status).toBe("no");
  expect(shishu({ loanPaise: 5_000_001, field: "farming" }).status).toBe("no");
});

test("Udyam: no without a PAN, and never likely while the GST limit is not in a saved document", () => {
  expect(udyam(false)).toMatchObject({ code: "udyam", status: "no", missing: [] });
  expect(udyam(null)).toMatchObject({ status: "need_info", missing: ["hasPan"] });
  expect(udyam(true)).toMatchObject({ status: "need_info", missing: ["gstin"] });
});

test.each(Object.entries(facts))("%s: the quote is on the named page of the saved text", (_, fact) => {
  // The text copies are split by headings such as "[page 4]". The quote must be under the right one.
  const passages = read(fact.textFile).split(/^(?=\[)/m).filter((p) => p.startsWith(`[${fact.page}]`));
  expect(passages.some((p) => p.includes(fact.quote))).toBe(true);
  const sources = read("sources.md");
  for (const part of [`${fact.sourceTitle} |`, fact.sourceUrl, fact.textFile, fact.readOn]) expect(sources).toContain(part);
});

test("every answer has a quote from its own source", () => {
  const all = [shishu(), shishu({ loanPaise: 5_000_001 }), shishu({ field: "farming" }), udyam(false), udyam(null), udyam(true)];
  expect(all.map(quoteFor)).toEqual([facts.shishuLimit, facts.shishuLimit, facts.mudraWork, facts.udyamPan, facts.udyamPan,
    facts.udyamGst].map((f) => f.quote));
});

test("papers are only the ones the saved documents name", () => {
  expect(udyamPapers.map((p) => p.code)).toEqual(["aadhaar", "pan", "gstin"]);
  expect(udyamPapers.map((p) => p.fact.quote).join(" ")).toMatch(/Aadhaar.*PAN.*GSTIN/);
});
