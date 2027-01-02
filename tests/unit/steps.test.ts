import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { addHelper } from "./flow";
import { POST as join } from "@/app/api/join/route";
import { POST as say } from "@/app/api/say/route";
import { POST as choose } from "@/app/api/choose/route";
import { POST as voice } from "@/app/api/voice/route";

const her = "11111111-1111-4111-8111-111111111111";
let n = 0;
const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
const typed = async (text: string) => (await say(post({ clientId: id(), text }))).json();
const tap = async (choice: string) => (await choose(post({ clientId: id(), choice }))).json();
const last = (s: { messages: { text: string }[] }) => s.messages.at(-1)!.text;
beforeEach(() => { reset(); signIn(her); });

test("typed run in English: problem, field, place", async () => {
  await join(post({ role: "founder", lang: "en" }));
  let s = await typed("I make pickles and they do not sell");
  expect([s.step, last(s)]).toEqual(["FIELD", "Thank you for telling me. Is your work Food?"]);
  expect(s.choices.map((c: { id: string }) => c.id)).toEqual(["yes", "no"]);
  s = await typed("yes");
  expect([s.step, last(s)]).toEqual(["PLACE", "Which town or district is your work in?"]);
  s = await typed("Madurai.");
  expect(s.step).toBe("ASK_NUMBERS");
  expect(last(s)).toMatch(/^Thank you. Next/);
  expect(s.messages.map((m: { who: string }) => m.who)).toEqual(["saathi", "me", "saathi", "me", "saathi", "me", "saathi"]);
  const person = fake.db.tables.people![0]!;
  expect([person.field, person.district]).toEqual(["food", "Madurai"]);
  expect(fake.db.tables.conversations![0]!.data).toMatchObject({ problem_words: "I make pickles and they do not sell", field: "food", district: "Madurai" });
});

test("typed run in Tamil: problem, field, place", async () => {
  await join(post({ role: "founder", lang: "ta" }));
  let s = await typed("என் ஊறுகாய் விற்கவில்லை");
  expect(last(s)).toBe("சொன்னதற்கு நன்றி. உங்கள் தொழில் உணவு தானா?");
  expect(s.choices.map((c: { label: string }) => c.label)).toEqual(["ஆம்", "இல்லை"]);
  s = await typed("ஆம்");
  expect(last(s)).toBe("உங்கள் தொழில் எந்த ஊரில் அல்லது மாவட்டத்தில் உள்ளது?");
  s = await typed("மதுரை");
  expect(s.step).toBe("ASK_NUMBERS");
  expect(fake.db.tables.people![0]!.district).toBe("மதுரை");
});

test("no field heard: buttons; a no reopens the buttons; only offered buttons are taken", async () => {
  await join(post({ role: "founder", lang: "en" }));
  let s = await typed("business is slow");
  expect(last(s)).toMatch(/What work do you do/);
  expect(s.choices).toHaveLength(13);
  expect((await choose(post({ clientId: id(), choice: "yes" }))).status).toBe(400);
  s = await typed("hmm");
  expect([s.step, last(s)]).toEqual(["FIELD", "I did not follow. Tap your work below, or say it again."]);
  s = await tap("tailoring");
  expect(s.step).toBe("PLACE");
  expect(s.messages.at(-2).text).toBe("Tailoring"); // her tap shows as her words

  reset(); await join(post({ role: "founder", lang: "en" }));
  await typed("I sell pickles");
  s = await tap("no");
  expect([s.step, s.choices.length]).toEqual(["FIELD", 13]);
});

// Meena: asks for a loan, sells pickles near Thanjavur. Every number below is from docs/API.md section 5.
const spoken = async (words: string) => {
  const form = new FormData();
  form.append("clientId", id());
  form.append("audio", new Blob([words], { type: "audio/webm" }), "clip");
  return (await voice(new Request("http://test/api/voice", { method: "POST", body: form }))).json();
};
async function toNumbers(lang: "en" | "ta" = "en") {
  await join(post({ role: "founder", lang }));
  await typed("I need a loan for my pickles");
  await typed("yes");
  const s = await typed("Thanjavur");
  expect(s.step).toBe("ASK_NUMBERS");
  return s;
}
async function meena() {
  await toNumbers();
  await tap("start");
  let s = await tap("jar");
  expect([s.step, last(s)]).toEqual(["PRICE", "What price do you sell one jar for?"]);
  for (const n of ["90", "70", "9", "2,400"]) s = await typed(n);
  expect(s.step).toBe("UNITS");
  return typed("150");
}
const ids = (s: { choices: { id: string }[] }) => s.choices.map((c) => c.id);

test("typed worked example: she loses Rs 5 a jar, the sum is saved, and she may pick a founder; no bank person has joined, so none is offered", async () => {
  let s = await meena();
  expect(s.step).toBe("CAUSE");
  expect(last(s)).toBe("One jar costs you 95 rupees and you sell it for 90. You lose 5 rupees each time. A loan would add to this.");
  expect(s.messages.at(-2)).toMatchObject({ kind: "account", hasVoice: false });
  expect(s.account).toMatchObject({ unitName: "jar", input: { pricePaise: 9000, unitsPerMonth: 150 },
    result: { fullCostPaise: 9500, perUnitPaise: -500, suggestedPricePaise: 12000 } });
  expect(fake.db.tables.checks).toEqual([expect.objectContaining({ founder_id: her, cause: "BELOW_COST" })]);
  expect(s.choices.map((c: { label: string }) => c.label)).toEqual(["Fix the price first", "Talk to a founder"]);
  s = await tap("person");
  expect([s.step, last(s)]).toEqual(["PERSON_YES", expect.stringMatching(/^Shall I ask up to 3 people/)]);
});

test("her price is the real problem, so a founder is asked, not the banker; the bank is asked when she picks it", async () => {
  const founder = "aaaaaaaa-0000-4000-8000-000000000001", banker = "aaaaaaaa-0000-4000-8000-000000000002";
  for (const [say, asked, want] of [[() => tap("person"), founder, { kind: "advice", problem: "pricing" }],
    [() => tap("bank"), banker, { kind: "money", problem: "money" }], [() => typed("I want the bank"), banker, { kind: "money", problem: "money" }]] as const) {
    reset(); signIn(her);
    addHelper(founder); addHelper(banker, { work_kind: "banker" });
    await meena(); await say();
    expect((await tap("yes")).step).toBe("ASKING");
    expect(fake.db.tables.offers!.map((o) => o.helper_id)).toEqual([asked]);
    expect(fake.db.tables.requests![0]).toMatchObject(want);
  }
});

test("the bank button shows when a verified bank person has joined, free or not", async () => {
  const banker = "aaaaaaaa-0000-4000-8000-000000000002";
  for (const [more, shown] of [[{ free_until: null }, true], [{}, true], [{ verified: false }, false]] as const) {
    reset(); signIn(her);
    addHelper(banker, { work_kind: "banker", ...more });
    expect(ids(await meena())).toEqual(shown ? ["fix", "person", "bank"] : ["fix", "person"]);
  }
});

test("a spoken number is read back and used only after a yes; 'no, 95' replaces it", async () => {
  await toNumbers(); await tap("start"); await tap("jar");
  let s = await spoken("90");
  expect([s.step, last(s), ids(s)]).toEqual(["PRICE", "ninety rupees. Is that right?", ["yes", "no", "skip"]]);
  s = await spoken("no, 95");
  expect([s.step, last(s)]).toEqual(["PRICE", "ninety-five rupees. Is that right?"]);
  s = await spoken("no");
  expect([s.step, last(s), ids(s)]).toEqual(["PRICE", "What price do you sell one jar for?", ["skip"]]);
  await spoken("90");
  s = await tap("yes");
  expect(s.step).toBe("MATERIAL");
  expect(fake.db.tables.conversations![0]!.data).toMatchObject({ numbers: { price: 9000 }, pending: null });
});

test("Tamil read-back says the number in Tamil words", async () => {
  await toNumbers("ta"); await tap("start"); await tap("jar");
  expect(last(await spoken("2400"))).toBe("இரண்டாயிரத்து நானூறு ரூபாய். சரியா?");
});

test("a negative, zero units and a number in words typed are refused or read back", async () => {
  await toNumbers(); await tap("start"); await tap("jar");
  let s = await typed("minus -5");
  expect([s.step, last(s)]).toEqual(["PRICE", "That cannot be below zero. Please say it again."]);
  s = await typed("it is about 90 rupees"); // the AI read it, so she confirms it
  expect(last(s)).toBe("ninety rupees. Is that right?");
  for (const n of ["yes", "70", "9", "2400"]) s = await typed(n);
  s = await typed("0");
  expect([s.step, last(s)]).toEqual(["UNITS", "Please say at least one."]);
});

test("she may skip the numbers: a loan question gets the loan page", async () => {
  await toNumbers();
  const s = await tap("skip");
  expect(s.step).toBe("SOLVED");
  expect(s.messages.at(-1)).toMatchObject({ data: { link: "/loan" } });
  expect(fake.db.tables.checks ?? []).toHaveLength(0);
});

test("fix the price: Rs 120 and 3,750 a month; yes means she tries it", async () => {
  await meena();
  let s = await tap("fix");
  expect([s.step, last(s)]).toEqual(["SOLVED",
    "Sell one jar for 120 rupees. If you keep selling 150 a month, you make 3,750 rupees a month. Did this solve your problem?"]);
  s = await typed("yes");
  expect([s.step, s.input]).toEqual(["TRYING", "none"]);
});

const story = (id: string, o: Record<string, unknown>) => ({ id, helper_id: null, kind: "story", field: "food", problem: "pricing",
  stage: "running", text_en: `Story ${id}.`, text_ta: `கதை ${id}.`, teller_name: null, worked_count: 0, is_demo: true, approved: true, ...o });

test("no after the fix: stories in order, a skipped story never comes back, then a person", async () => {
  await meena();
  fake.db.tables.stories = [story("a", {}), story("b", { field: "crafts" }), story("l", { kind: "lesson", problem: "customers" }),
    story("u", { approved: false }), story("x", { field: "crafts", problem: "staff" })];
  await tap("fix");
  let s = await typed("no");
  expect([s.step, ids(s)]).toEqual(["SUGGEST", ["try", "story", "person"]]); // steps from all of them come first
  s = await tap("story");
  expect([s.step, last(s), ids(s)]).toEqual(["STORY", "A demo story. Story a. Would you try this?", ["try", "another", "person"]]);
  expect(s.messages.at(-1)).toMatchObject({ kind: "story", hasVoice: true, data: { storyId: "a", isDemo: true } });
  const seen = ["a"];
  for (let i = 0; i < 2; i++) seen.push((s = await tap("another")).messages.at(-1).data.storyId);
  expect(seen).toEqual(["a", "b", "l"]);
  s = await tap("another");
  expect([last(s), ids(s)]).toEqual(["I have no more stories for this yet. Shall I find a person for you?", ["person"]]);
  s = await tap("person");
  expect(s.step).toBe("PERSON_YES");
});

test("trying a story keeps which one", async () => {
  await meena();
  fake.db.tables.stories = [story("a", {})];
  await tap("fix"); await typed("no");
  const s = await tap("try");
  expect(s.step).toBe("TRYING");
  expect(fake.db.tables.conversations![0]!.data).toMatchObject({ tried_story: "a" });
});
