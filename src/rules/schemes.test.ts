import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { checkSchemes } from "@/rules";

test("until B2, both schemes ask for more and name the facts she has not given", () => {
  const answers = checkSchemes({ loanPaise: null, field: null, hasPan: null });
  expect(answers.map((a) => [a.code, a.status, a.missing])).toEqual([
    ["mudra_shishu", "need_info", ["loanPaise", "field"]],
    ["udyam", "need_info", ["hasPan"]],
  ]);
});

test("nothing is promised yet, even when every fact is known", () => {
  const answers = checkSchemes({ loanPaise: 4_500_000, field: "food", hasPan: true });
  expect(answers.map((a) => [a.status, a.missing])).toEqual([["need_info", []], ["need_info", []]]);
});

test("every source is one of the saved official ones", () => {
  const sources = readFileSync(new URL("./sources/sources.md", import.meta.url), "utf8");
  for (const a of checkSchemes({ loanPaise: null, field: null, hasPan: null })) {
    expect(sources).toContain(`${a.sourceTitle} |`);
    expect(sources).toContain(a.sourceUrl);
    expect(sources).toContain(a.page);
    expect(sources).toContain(a.readOn);
  }
});
