import "server-only";
import { CheckInput, Field, HelpKind, Problem, type AppState, type Cause, type CheckResult, type Choice, type FeedMessage, type Lang,
  type Story } from "@/contracts";
import { findCause, numberInWords, runCheck } from "@/rules";
import { pickStory } from "@/stories";
import { rupees, t, type TextKey } from "@/text";
import { db } from "../db";
import { findHelpers, hasBanker, rankHelpers, similarTo, type Picked } from "../match";
import { allow } from "../session";
import { closest, suggest } from "../suggest";
import { isPlainNumber, understand } from "../understand";

export type Data = Record<string, unknown>;
export interface Turn { text: string | null; choice: string | null; lang: Lang; spoken: boolean; personId: string }
export interface Said { key: TextKey; vars?: Record<string, string | number>; kind?: FeedMessage["kind"]; data?: Data }
export interface Outcome {
  step: string; data: Data; say: Said[]; person?: { field?: Field; district?: string };
  check?: { input: CheckInput; result: CheckResult; cause: Cause["code"] };
  // All three are written after the step is saved, so they happen once.
  ask?: Ask;
  tryStory?: string | null; // she will try something: day 5 asks. The story she tries, or null
  day5?: { followupId: unknown; outcome: Day5 };
}
export type Day5 = "worked" | "not_tried" | "failed";
export interface Ask {
  id: string; kind: "money" | "advice"; field: Field | null; problem: Problem | null; cause: string | null;
  summary: string; isLocal: boolean; district: string | null; helpers: Picked[];
}
export interface Step {
  input: AppState["input"];
  choices: (lang: Lang, data: Data) => Choice[];
  handle: (turn: Turn, data: Data) => Promise<Outcome>;
}

const fieldKey = (f: Field) => `field_${f}` as TextKey;
const pick = (lang: Lang, ...list: [string, TextKey][]): Choice[] => list.map(([id, key]) => ({ id, label: t(lang, key) }));
const yesNo = (lang: Lang) => pick(lang, ["yes", "yes"], ["no", "no"]);
const fieldButtons = (lang: Lang): Choice[] => Field.options.map((f) => ({ id: f, label: t(lang, fieldKey(f)) }));
// Short yes and no are read by code, so they need no AI call.
const plainYes = /^\s*(yes|yeah|ok|ஆம்|ஆமா|ஆமாம்|சரி|ஆம் சரி)\s*[.!]?\s*$/iu;
const plainNo = /^\s*(no|nope|இல்லை|இல்ல|வேண்டாம்)\s*[.!]?\s*$/iu;
const plainAnswer = (text: string | null) => (text && plainYes.test(text) ? "yes" : text && plainNo.test(text) ? "no" : null);

/** Her tap, a plain yes or no, or else what the AI form says she meant (yes, no, ask_person...). */
async function heard(turn: Turn, question: string): Promise<string | null> {
  const plain = turn.choice ?? plainAnswer(turn.text);
  if (plain || !turn.text) return plain;
  return (await understand(turn.text, turn.lang, question))?.intent ?? null;
}

function toPlace(field: Field, data: Data): Outcome {
  return { step: "PLACE", data: { ...data, field }, say: [{ key: "ask_place" }], person: { field } };
}

// ---- Her numbers. A typed number is used at once; a spoken one, or one the AI read from words, only after her yes.
type NumKey = "price" | "material" | "packaging" | "monthly" | "units";
interface NumberAsk { step: string; key: NumKey; ask: TextKey; max: number }
const NUMBERS: NumberAsk[] = [ // max is in paise, or units for "units"
  { step: "PRICE", key: "price", ask: "ask_price", max: 1_000_000_000 },
  { step: "MATERIAL", key: "material", ask: "ask_material", max: 1_000_000_000 },
  { step: "PACKAGING", key: "packaging", ask: "ask_packaging", max: 1_000_000_000 },
  { step: "MONTHLY", key: "monthly", ask: "ask_monthly", max: 10_000_000_000 },
  { step: "UNITS", key: "units", ask: "ask_units", max: 1_000_000 },
];
const UNITS = ["jar", "kilo", "customer"] as const;
const unitOf = (data: Data) => `unit_${String(data.unit)}` as TextKey;
const question = (n: NumberAsk, data: Data): Said => ({ key: n.ask, vars: { unit: unitOf(data) } });

/** One number question. `accepted` and `skipped` say where she goes next. */
function numberStep(n: NumberAsk, accepted: (value: number, data: Data, lang: Lang) => Outcome | Promise<Outcome>,
  skipped: (data: Data, lang: Lang) => Outcome | Promise<Outcome>): Step {
  const isCount = n.key === "units";
  return {
    input: "number",
    choices: (lang, data) => [...(typeof data.pending === "number" ? yesNo(lang) : []), ...pick(lang, ["skip", "skip"])],
    async handle(turn, data) {
      const stay = (say: Said, pending: number | null = null): Outcome => ({ step: n.step, data: { ...data, pending }, say: [say] });
      const accept = (value: number) => accepted(value, { ...data, pending: null }, turn.lang);
      if (turn.choice === "skip") return skipped({ ...data, pending: null }, turn.lang);
      const pending = typeof data.pending === "number" ? data.pending : null;
      const plain = turn.choice ?? plainAnswer(turn.text);
      if (pending !== null && plain === "yes") return accept(pending);

      const digits = turn.text && isPlainNumber(turn.text) ? Number(turn.text.replace(/[^\d.]/g, "")) : null;
      const form = digits === null && !plain && turn.text ? await understand(turn.text, turn.lang, t("en", n.ask, { unit: unitOf(data) })) : null;
      if (pending !== null && form?.intent === "yes" && form.number === null) return accept(pending);
      const said = digits ?? form?.number ?? null;
      if (said === null) { // the question comes again, after a hint unless she just said no to the read-back
        const no = pending !== null && (plain === "no" || form?.intent === "no"), again = stay(question(n, data));
        return no ? again : { ...again, say: [{ key: "say_number" }, ...again.say] };
      }
      if (said < 0) return stay({ key: "no_minus" });
      const value = Math.round(isCount ? said : said * 100);
      if (isCount && value < 1) return stay({ key: "need_one" });
      if (value > n.max) return stay({ key: "too_big" });
      if (digits !== null && !turn.spoken) return accept(value);
      // "no, ninety" lands here too: the new value replaces the old one and is read back.
      return stay({ key: isCount ? "read_back_count" : "read_back", vars: { amount: numberInWords(isCount ? value : value / 100, turn.lang) } }, value);
    },
  };
}

const checkStep = (n: NumberAsk, i: number) => numberStep(n, (value, data, lang) => {
  const next = { ...data, numbers: { ...(data.numbers as Data), [n.key]: value } }, after = NUMBERS[i + 1];
  return after ? { step: after.step, data: next, say: [question(after, next)] } : afterNumbers(next, lang);
}, (data, lang) => afterNumbers({ ...data, numbers: null }, lang));

/** Day 5, "it worked": her new price through the same sum, so she sees what changed. Code works it out. */
const NEW_PRICE: NumberAsk = { step: "NEW_PRICE", key: "price", ask: "ask_new_price", max: 1_000_000_000 };
function newSum(price: number, data: Data): Outcome {
  const input = { ...(data.check as { input: CheckInput }).input, pricePaise: price };
  const result = runCheck(input), profit = result.monthlyProfitPaise;
  return { step: "DONE", data: { ...data, check: { input, result } }, check: { input, result, cause: findCause(result, price, null).code },
    say: [{ key: "account", kind: "account" }, { key: profit < 0 ? "new_sum_loss" : "new_sum", vars: { unit: unitOf(data), price: rupees(price),
      units: input.unitsPerMonth.toLocaleString("en-IN"), profit: rupees(Math.abs(profit)) } }] };
}

/** Code works out the sum and the cause from her confirmed numbers only. */
async function afterNumbers(data: Data, lang: Lang): Promise<Outcome> {
  const asked = HelpKind.safeParse(data.asked_for).data ?? null;
  const n = data.numbers as Record<NumKey, number> | null;
  if (!n) return help(findCause(null, null, asked), data, lang, []);
  const input = CheckInput.parse({ pricePaise: n.price, materialPaise: n.material, packagingPaise: n.packaging,
    monthlyFixedPaise: n.monthly, unitsPerMonth: n.units, loanPaise: null, loanMonths: 36 });
  const result = runCheck(input), cause = findCause(result, input.pricePaise, asked), unit = unitOf(data);
  const next = { ...data, check: { input, result } };
  const check = { input, result, cause: cause.code };
  const book: Said = { key: "account", kind: "account" };
  if (cause.problem !== "pricing")
    return { ...(await help(cause, next, lang, [book, { key: "cause_fine", vars: { profit: rupees(result.monthlyProfitPaise) } }])), check };
  const line: Said = cause.code === "THIN_MARGIN"
    ? { key: "cause_thin", vars: { unit, gain: rupees(result.perUnitPaise) } }
    : { key: asked === "money" ? "cause_loss_loan" : "cause_loss",
        vars: { unit, cost: rupees(result.fullCostPaise), price: rupees(input.pricePaise), loss: rupees(-result.perUnitPaise) } };
  // She may still pick the bank, but only if a bank person has joined.
  const bank = asked === "money" && await hasBanker();
  return { step: "CAUSE", data: { ...next, cause: cause.code, help_kind: cause.kind, story_problem: "pricing", bank }, say: [book, line], check };
}

async function help(cause: Cause, data: Data, lang: Lang, before: Said[]): Promise<Outcome> {
  const problem = cause.code === "AS_ASKED" ? (Problem.safeParse(data.problem).data ?? cause.problem) : cause.problem;
  const next = { ...data, cause: cause.code, help_kind: cause.kind, story_problem: problem };
  if (cause.kind === "money") return { step: "SOLVED", data: next, say: [...before, { key: "help_money", data: { link: "/loan" } }] };
  return toStory(next, lang, before); // advice, marketing, licences and product: what others did comes first, then a person
}

async function fixPrice(data: Data, lang: Lang): Promise<Outcome> {
  const { input, result } = data.check as { input: CheckInput; result: CheckResult };
  const unit = unitOf(data), price = result.suggestedPricePaise;
  if (price === null) return toStory(data, lang, [{ key: "help_thin", vars: { unit } }]);
  const after = runCheck({ ...input, pricePaise: price });
  return { step: "SOLVED", data: { ...data, new_price: price }, say: [{ key: "help_price",
    vars: { unit, price: rupees(price), units: input.unitsPerMonth.toLocaleString("en-IN"), profit: rupees(after.monthlyProfitPaise) } }] };
}

/** The real cause decides who can help. What she asked for counts only before the cause is known, or when she picks the bank. */
const toPerson = (data: Data, kind: unknown = data.help_kind ?? data.asked_for): Outcome =>
  ({ step: "PERSON_YES", data: { ...data, person_kind: kind === "money" ? "money" : "advice", asked_ids: [] },
    say: [{ key: "ask_connect" }] });
/** The story is named only when she came from one, so a price fix or a chat never credits an old story. */
const trying = (data: Data, story: string | null): Outcome =>
  ({ step: "TRYING", data: { ...data, tried_story: story }, say: [{ key: "trying" }], tryStory: story });
const skipStory = (data: Data, id: unknown): Data => ({ ...data, skip_ids: [...((data.skip_ids as string[] | undefined) ?? []), id] });

/** Her yes to a person: code picks up to 3 verified free helpers, new ones first if she asks again. Nobody free means she hears so at once. */
async function askPeople(data: Data, personId: string): Promise<Outcome> {
  if (!(await allow(personId, "request", 5, 86_400))) return { step: "NOBODY_FREE", data, say: [{ key: "too_many_requests" }] };
  const kind = data.person_kind === "money" ? "money" : "advice";
  const field = Field.safeParse(data.field).data ?? null;
  const problem = kind === "money" ? "money" : Problem.safeParse(data.story_problem).data ?? Problem.safeParse(data.problem).data ?? null;
  const district = typeof data.district === "string" ? data.district : null;
  const isLocal = data.is_local === true;
  const want = { kind, field, problem, isLocal, district, state: null, country: "India" } as const;
  const free = await findHelpers(), asked = (data.asked_ids as string[] | undefined) ?? [];
  const fresh = rankHelpers(free.filter((h) => !asked.includes(h.id)), want);
  const helpers = fresh.length ? fresh : rankHelpers(free, want);
  if (!helpers.length) return { step: "NOBODY_FREE", data, say: [{ key: "nobody_free" }] };
  const id = crypto.randomUUID();
  const summary = (typeof data.summary_en === "string" ? data.summary_en : "").slice(0, 300); // from masked words
  return { step: "ASKING", data: { ...data, request_id: id, chat_id: null, asked_ids: [...asked, ...helpers.map((h) => h.id)] }, say: [{ key: "asking", vars: { n: helpers.length } }],
    ask: { id, kind, field, problem, cause: typeof data.cause === "string" ? data.cause : null, summary, isLocal, district, helpers } };
}

// ---- Stories: the database finds the candidates, C's pickStory decides.
interface StoryRow { id: string; helper_id: string | null; kind: Story["kind"]; field: Field; problem: Story["problem"]; stage: Story["stage"];
  text_en: string; text_ta: string; teller_name: string | null; worked_count: number; is_demo: boolean }

async function toStory(data: Data, lang: Lang, before: Said[]): Promise<Outcome> {
  const problem = Problem.safeParse(data.story_problem).data ?? Problem.safeParse(data.problem).data ?? "growth";
  const field = Field.safeParse(data.field).data ?? null;
  const skipIds = (data.skip_ids as string[] | undefined) ?? [];
  const q = db.from("stories").select("id, helper_id, kind, field, problem, stage, text_en, text_ta, teller_name, worked_count, is_demo")
    .eq("approved", true);
  // All values are checked enums, so they are safe inside the filter. Stories from every field and every teller are read.
  const near = [problem, ...similarTo(problem)].map((p) => `problem.eq.${p}`);
  const { data: rows, error } = await q.or([...near, ...(field ? [`field.eq.${field}`] : [])].join(","))
    .order("worked_count", { ascending: false }).limit(200);
  if (error) throw error;
  const stories = (rows as StoryRow[]).map((r): Story => ({ id: r.id, helperId: r.helper_id, kind: r.kind, field: r.field, problem: r.problem,
    stage: r.stage, textEn: r.text_en, textTa: r.text_ta, tellerName: r.teller_name, workedCount: r.worked_count, isDemo: r.is_demo }));
  const open = closest(stories.filter((s) => !skipIds.includes(s.id)), { problem, field });
  // Once per problem, and only with two stories or more: one story is its own suggestion.
  if (!data.suggested && open.length > 1) {
    const list = await suggest(open, lang, typeof data.summary_en === "string" ? data.summary_en : "", sumsLine(data));
    if (list) return { step: "SUGGEST", data: { ...data, suggested: true }, say: [...before,
      { key: open.some((s) => s.isDemo) ? "suggest_demo" : "suggest", vars: { n: open.length, steps: list.map((s, i) => `${i + 1}. ${s}`).join(" ") } }] };
  }
  const hit = pickStory(stories, { problem, field, skipIds }) ?? (open[0] ? { story: open[0], reason: "other_field" as const } : null);
  if (!hit) return { step: "STORY", data: { ...data, story_id: null }, say: [...before, { key: "no_story" }] };
  const s = hit.story;
  return { step: "STORY", data: { ...data, story_id: s.id }, say: [...before, { key: s.isDemo ? "story_line_demo" : "story_line", kind: "story",
    vars: { text: lang === "ta" ? s.textTa : s.textEn }, data: { storyId: s.id, isDemo: s.isDemo, reason: hit.reason } }] };
}

/** Her own sums in words, so the steps may use them. */
function sumsLine(data: Data): string {
  const c = data.check as { input: CheckInput; result: CheckResult } | undefined;
  if (!c) return "";
  const newPrice = c.result.suggestedPricePaise;
  return `One ${String(data.unit)} costs her ${rupees(c.result.fullCostPaise)} and sells for ${rupees(c.input.pricePaise)}.${newPrice ? ` A price of ${rupees(newPrice)} was suggested.` : ""}`;
}

const still = (step: string): Step => ({ input: "none", choices: () => [], handle: async (_turn, data) => ({ step, data, say: [] }) });

/** One entry per step. Code decides where she goes next; the AI only fills the form. */
export const steps: Record<string, Step> = {
  PROBLEM: {
    input: "talk", choices: () => [],
    async handle(turn, data) {
      const form = turn.text ? await understand(turn.text, turn.lang, t("en", "hello")) : null;
      const next = { ...data, problem_words: turn.text, problem: form?.problem ?? null, asked_for: form?.asked_for ?? null,
        summary_en: form?.summary_en ?? null, is_local: form?.is_local ?? null, field_guess: form?.field ?? null };
      return form?.field
        ? { step: "FIELD", data: next, say: [{ key: "check_field", vars: { field: fieldKey(form.field) } }] }
        : { step: "FIELD", data: next, say: [{ key: "ask_field" }] };
    },
  },

  FIELD: {
    input: "talk",
    choices: (lang, data) => (data.field_guess ? yesNo(lang) : fieldButtons(lang)),
    async handle(turn, data) {
      const guess = Field.safeParse(data.field_guess);
      if (guess.success) {
        const plain = turn.choice ?? plainAnswer(turn.text);
        const form = plain ? null : await understand(turn.text ?? "", turn.lang, t("en", "check_field", { field: fieldKey(guess.data) }));
        if (form?.field && form.field !== guess.data) return toPlace(form.field, data); // "no, I do tailoring"
        const answer = plain ?? form?.intent;
        if (answer === "yes") return toPlace(guess.data, data);
        if (answer === "no") return { step: "FIELD", data: { ...data, field_guess: null }, say: [{ key: "ask_field" }] };
        return { step: "FIELD", data, say: [{ key: "check_field", vars: { field: fieldKey(guess.data) } }] };
      }
      const tapped = Field.safeParse(turn.choice);
      if (tapped.success) return toPlace(tapped.data, data);
      const form = turn.text ? await understand(turn.text, turn.lang, t("en", "ask_field")) : null;
      if (form?.field) return toPlace(form.field, data);
      return { step: "FIELD", data, say: [{ key: "pick_field" }] };
    },
  },

  PLACE: {
    input: "talk", choices: () => [],
    async handle(turn, data) {
      const words = turn.text?.trim() ?? "";
      if (!words) return { step: "PLACE", data, say: [{ key: "not_clear" }] };
      // shortcut: a short answer is taken as the place itself; the AI only trims longer sentences.
      const form = words.split(/\s+/).length > 3 ? await understand(words, turn.lang, t("en", "ask_place")) : null;
      const district = (form?.place ?? words).replace(/[.!?,]+$/, "").slice(0, 60);
      return { step: "ASK_NUMBERS", data: { ...data, district }, say: [{ key: "ask_numbers" }], person: { district } };
    },
  },

  ASK_NUMBERS: {
    input: "talk", choices: (lang) => pick(lang, ["start", "start_numbers"], ["skip", "skip"]),
    async handle(turn, data) {
      const a = await heard(turn, t("en", "ask_numbers"));
      if (a === "start" || a === "yes") return { step: "UNIT", data, say: [{ key: "ask_unit" }] };
      if (a === "skip" || a === "no") return afterNumbers({ ...data, numbers: null }, turn.lang);
      return { step: "ASK_NUMBERS", data, say: [{ key: "pick_one" }] };
    },
  },

  UNIT: {
    input: "talk", choices: (lang) => pick(lang, ["jar", "by_jar"], ["kilo", "by_kilo"], ["customer", "by_customer"]),
    async handle(turn, data) {
      // Read by code: the three words are few, so no AI call.
      const words = turn.text ?? "";
      const unit = UNITS.find((u) => u === turn.choice) ?? (/jar|bottle|ஜாடி|பாட்டில்/iu.test(words) ? "jar"
        : /kilo|kg|கிலோ/iu.test(words) ? "kilo" : /customer|plate|வாடிக்கை/iu.test(words) ? "customer" : null);
      if (!unit) return { step: "UNIT", data, say: [{ key: "pick_one" }] };
      const next = { ...data, unit, numbers: {}, pending: null };
      return { step: "PRICE", data: next, say: [question(NUMBERS[0]!, next)] };
    },
  },

  ...Object.fromEntries(NUMBERS.map((n, i) => [n.step, checkStep(n, i)])),

  CAUSE: {
    input: "talk",
    choices: (lang, data) => pick(lang, ["fix", "fix_price"], ["person", "founder_person"],
      ...(data.bank ? [["bank", "bank_person"] as [string, TextKey]] : [])),
    async handle(turn, data) {
      if (turn.choice === "bank" || (data.bank && /bank|வங்கி/iu.test(turn.text ?? ""))) return toPerson(data, "money");
      const a = await heard(turn, `${t("en", "fix_price")}, or talk to a person?`);
      if (a === "person" || a === "ask_person") return toPerson(data); // her choice wins, even after a loss
      if (a === "fix" || a === "yes") return fixPrice(data, turn.lang);
      return { step: "CAUSE", data, say: [{ key: "pick_one" }] };
    },
  },

  HELP: { // no longer entered; kept for anyone who was here when it changed
    input: "talk", choices: (lang) => pick(lang, ["person", "founder_person"], ["not_now", "not_now"]),
    async handle(turn, data) {
      const a = await heard(turn, t("en", "help_honest"));
      if (a === "person" || a === "ask_person" || a === "yes") return toPerson(data);
      if (a === "not_now" || a === "no") return toStory(data, turn.lang, []);
      return { step: "HELP", data, say: [{ key: "pick_one" }] };
    },
  },

  SOLVED: {
    input: "talk", choices: yesNo,
    async handle(turn, data) {
      const a = await heard(turn, t("en", "ask_solved"));
      if (a === "yes") return trying(data, null);
      if (a === "no") return toStory(data, turn.lang, []);
      if (a === "ask_person") return toPerson(data);
      return { step: "SOLVED", data, say: [{ key: "ask_solved" }] };
    },
  },

  SUGGEST: {
    input: "talk", choices: (lang) => pick(lang, ["try", "try_this"], ["story", "hear_story"], ["person", "talk_someone"]),
    async handle(turn, data) {
      const a = await heard(turn, "Would you try these steps?");
      if (a === "try" || a === "yes") return trying(data, null);
      if (a === "person" || a === "ask_person") return toPerson(data);
      if (a === "story" || a === "no") return toStory(data, turn.lang, []);
      return { step: "SUGGEST", data, say: [{ key: "pick_one" }] };
    },
  },

  STORY: {
    input: "talk",
    choices: (lang, data) => data.story_id
      ? pick(lang, ["try", "try_this"], ["another", "another"], ["person", "talk_someone"]) : pick(lang, ["person", "talk_someone"]),
    async handle(turn, data) {
      const a = await heard(turn, "Would you try what this founder did?");
      if (a === "person" || a === "ask_person" || (!data.story_id && a === "yes")) return toPerson(data);
      if (data.story_id && (a === "try" || a === "yes")) return trying(data, String(data.story_id));
      if (data.story_id && (a === "another" || a === "no"))
        return toStory(skipStory(data, data.story_id), turn.lang, []);
      return { step: "STORY", data, say: [{ key: "pick_one" }] };
    },
  },

  PERSON_YES: {
    input: "talk", choices: yesNo,
    async handle(turn, data) {
      const a = await heard(turn, t("en", "ask_connect"));
      if (a === "yes") return askPeople(data, turn.personId); // her recorded yes: talk.ts writes the consent before any offer
      if (a === "no") return toStory(data, turn.lang, []);
      return { step: "PERSON_YES", data, say: [{ key: "ask_connect" }] };
    },
  },

  // Set by the cron (expire_requests) when nobody accepted in 3 minutes, or at once when nobody was free.
  NOBODY_FREE: {
    input: "talk", choices: (lang) => pick(lang, ["again", "ask_again"], ["story", "hear_story"]),
    async handle(turn, data) {
      const a = await heard(turn, t("en", "nobody_free"));
      if (a === "again" || a === "yes" || a === "ask_person") return askPeople(data, turn.personId);
      if (a === "story" || a === "no") return toStory(data, turn.lang, []);
      return { step: "NOBODY_FREE", data, say: [{ key: "pick_one" }] };
    },
  },

  TRYING: still("TRYING"), // ask_due_followups moves her to DAY5
  DAY5: {
    input: "talk", choices: (lang) => pick(lang, ["worked", "it_worked"], ["not_tried", "not_tried"], ["failed", "it_failed"]),
    async handle(turn, data) {
      const a = await heard(turn, t("en", "day5_ask"));
      const day5 = (outcome: Day5) => ({ day5: { followupId: data.followup_id, outcome } });
      if (a === "worked" || a === "yes") return { ...day5("worked"), ...(data.check
        ? { step: "NEW_PRICE", data: { ...data, pending: null }, say: [question(NEW_PRICE, data)] }
        : { step: "DONE", data, say: [{ key: "done" }] }) };
      if (a === "not_tried") return { ...day5("not_tried"), step: "TRYING", data, say: [{ key: "trying" }] };
      if (a === "failed" || a === "no")
        return { ...(await toStory(data.tried_story ? skipStory(data, data.tried_story) : data, turn.lang, [{ key: "sorry_failed" }])), ...day5("failed") };
      if (a === "ask_person") return toPerson(data); // she did not say how it went, so no outcome is recorded
      return { step: "DAY5", data, say: [{ key: "pick_one" }] };
    },
  },
  NEW_PRICE: numberStep(NEW_PRICE, newSum, (data) => ({ step: "DONE", data, say: [{ key: "done" }] })),
  DONE: still("DONE"),
  ASKING: still("ASKING"), // she waits; accept_offer or the cron moves her on
  CHAT: { ...still("CHAT"), input: "talk" }, // notes go to the other person through chat.ts, never through handle
  H_WAITING: still("H_WAITING"),
  H_READY: still("H_READY"),
};
