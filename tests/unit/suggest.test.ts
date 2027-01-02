import { fake, post, reset, signIn } from "./setup";
import { beforeEach, expect, test, vi } from "vitest";
import type { Story } from "@/contracts";
import { POST as join } from "@/app/api/join/route";
import * as llm from "@/server/providers/llm";
import { closest, suggest } from "@/server/suggest";
import { tap, typed } from "./flow";

const her = "11111111-1111-4111-8111-111111111111";
const s = (id: string, more: Partial<Story> = {}): Story => ({ id, helperId: null, kind: "story", field: "food", problem: "pricing", stage: "running",
  textEn: `I raised it from 80 to 110 rupees (${id}).`, textTa: "விலையை 110 ஆக்கினேன்.", tellerName: null, workedCount: 0, isDemo: false, ...more });
const row = (id: string, more = {}) => ({ id, helper_id: null, kind: "story", field: "food", problem: "customers", stage: "running",
  text_en: `Story ${id}.`, text_ta: `கதை ${id}.`, teller_name: null, worked_count: 0, is_demo: false, approved: true, ...more });
beforeEach(() => { reset(); signIn(her); vi.restoreAllMocks(); });

test("closest: this problem in her work, elsewhere, a similar one, then a lesson; the rest is left out", () => {
  const all = [s("lesson", { kind: "lesson", problem: "staff" }), s("similar", { problem: "competition", field: "digital" }), s("none", { problem: "staff" }),
    s("elsewhere", { field: "crafts", workedCount: 9 }), s("mine")];
  expect(closest(all, { problem: "pricing", field: "food" }).map((x) => x.id)).toEqual(["mine", "elsewhere", "similar", "lesson"]);
});

test("a number or link that came from nowhere, or a broken reply, is refused", async () => {
  const ai = vi.spyOn(llm, "askJson");
  const say = async (...steps: unknown[]) => { ai.mockResolvedValueOnce({ steps }); return suggest([s("a")], "en", "", "One jar costs her 2,400 and sells for 90."); };
  expect(await say("1. Raise it to 110 rupees.", "Your cost is 2400.")).toEqual(["Raise it to 110 rupees.", "Your cost is 2400."]);
  expect(await say("Raise it to 150 rupees.")).toBeNull();
  expect(await say("Look at www.example.com today.")).toBeNull();
  expect(await say()).toBeNull();
  ai.mockResolvedValueOnce(null);
  expect(await suggest([s("a")], "en", "", "")).toBeNull();
  expect(ai.mock.calls[0]![2]).toEqual({ timeoutMs: 5_000, tries: 1 }); // she never waits long for it
});

async function sellsNothing() {
  await join(post({ role: "founder", lang: "en" }));
  for (const words of ["I make pickles and they do not sell", "yes", "Madurai"]) await typed(words);
  return tap("skip");
}

test("she hears steps from everyone's approved stories first, then a story, then a person", async () => {
  fake.db.tables.stories = [row("a"), row("b", { field: "repair", problem: "growth" }), row("secret", { approved: false, text_en: "Never say this." })];
  const ai = vi.spyOn(llm, "askJson");
  let x = await sellsNothing();
  const prompt = ai.mock.calls.at(-1)![1];
  expect(prompt).toMatch(/Story a\.[\s\S]*Story b\./);
  expect(prompt).not.toMatch(/Never say this/);
  expect(x.step).toBe("SUGGEST");
  expect(x.messages.at(-1).text).toBe("From 2 founders' experience, try this. 1. Write down what one costs you. 2. Tell your regular buyers why the price changed. Would you try this, or talk to someone?");
  expect(x.choices.map((c: { id: string }) => c.id)).toEqual(["try", "story", "person"]);
  x = await tap("story");
  expect([x.step, x.messages.at(-1).data.storyId]).toEqual(["STORY", "a"]);
  x = await tap("another"); // no second round of steps; the similar story from other work comes next
  expect([x.step, x.messages.at(-1).data.storyId]).toEqual(["STORY", "b"]);
  expect((await tap("person")).step).toBe("PERSON_YES");
});

test("the AI is down, or there is one story: the story alone. Demo stories are named as such", async () => {
  fake.db.tables.stories = [row("a")];
  expect((await sellsNothing()).step).toBe("STORY");
  reset();
  fake.db.tables.stories = [row("a"), row("b", { is_demo: true })];
  expect((await sellsNothing()).messages.at(-1).text).toMatch(/^From 2 stories, some of them demo stories/);
  reset();
  fake.db.tables.stories = [row("a"), row("b")];
  const real = llm.askJson;
  vi.spyOn(llm, "askJson").mockImplementation(async (sys, user, quick) => user.includes("<stories>") ? null : real(sys, user, quick));
  expect((await sellsNothing()).step).toBe("STORY");
});
