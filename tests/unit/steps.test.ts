import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { POST as join } from "@/app/api/join/route";
import { POST as say } from "@/app/api/say/route";
import { POST as choose } from "@/app/api/choose/route";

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
