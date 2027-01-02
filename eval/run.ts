// Accuracy test: does Saathi hear the right kind of help? docs/AI_EVAL.md explains it. The cases are synthetic.
// Run: npx tsx --env-file=.env.local --conditions=react-server eval/run.ts tune   (or held)
// It calls the real understanding function with real providers, 7 seconds apart to stay inside the free limit.
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import type { Lang } from "@/contracts";
import { understand } from "@/server/understand";
import { t } from "@/text";

const asked = process.argv[2];
if (asked !== "tune" && asked !== "held") throw new Error("say which set: tune or held");
const set: "tune" | "held" = asked;
process.env.PROVIDERS = "real";

const file = (name: string) => new URL(name, import.meta.url);
const cases = readFileSync(file("cases.csv"), "utf8").replace(/^\uFEFF/, "").trim().split(/\r?\n/).slice(1).map((line) => {
  const m = line.match(/^(\d+),(tune|held),(en|ta),(?:"((?:[^"]|"")*)"|([^,"]*)),(\w+)$/);
  if (!m) throw new Error(`cannot read a case: ${line.split(",")[0]}`);
  return { id: Number(m[1]), set: m[2]!, lang: m[3] as Lang, text: (m[4] ?? m[5]!).replaceAll('""', '"'), expected: m[6]! };
}).filter((c) => c.set === set);

// The provider layer warns when it skips one, which is how we know who answered.
const skipped: string[] = [];
console.warn = (...parts: unknown[]) => { skipped.push(parts.join(" ")); };

async function main() {
  const rows = [];
  for (const [i, c] of cases.entries()) {
    if (i) await new Promise((r) => setTimeout(r, 7_000));
    skipped.length = 0;
    const form = await understand(c.text, c.lang, t("en", "hello"));
    const by = skipped.some((s) => s.startsWith("llm groq")) ? null : skipped.length ? "groq" : "gemini";
    // A reply that breaks the form is a miss. No reply at all is a failed call, and is not scored.
    const got = by === null ? "no_reply" : form ? form.asked_for ?? "none" : "bad_form";
    rows.push({ ...c, got, by, ok: got === c.expected });
    console.log(`${got === c.expected ? "ok  " : "MISS"} ${c.id} ${c.lang} expected ${c.expected}, got ${got} (${by ?? skipped.join("; ")})`);
  }

  const scored = rows.filter((r) => r.by !== null), right = scored.filter((r) => r.ok).length, failed = rows.length - scored.length;
  const percent = scored.length ? Math.round((right / scored.length) * 1000) / 10 : null;
  const out = file("results.json");
  const all = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : {};
  all[set] = { date: new Date().toISOString(), synthetic: true, model: process.env.GEMINI_MODEL, backup: process.env.GROQ_MODEL,
    cases: rows.length, right, percent, failedCalls: failed, answeredByGroq: rows.filter((r) => r.by === "groq").length,
    misses: scored.filter((r) => !r.ok).map(({ id, lang, text, expected, got }) => ({ id, lang, text, expected, got })) };
  writeFileSync(out, `${JSON.stringify(all, null, 2)}\n`);
  console.log(`\n${set}: ${right} of ${scored.length} right (${percent}%), ${failed} failed calls, ${all[set].answeredByGroq} answered by Groq`);
  process.exitCode = failed ? 1 : 0;
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
