import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { POST as join } from "@/app/api/join/route";
import { POST as choose } from "@/app/api/choose/route";
import { POST as end } from "@/app/api/chat/end/route";
import { POST as answer } from "@/app/api/helper/answer/route";
import { addHelper, askDueFollowups, fakeAcceptOffer, id, tap, toPersonYes, typed } from "./flow";

const her = "11111111-1111-4111-8111-111111111111", helper = "aaaaaaaa-0000-4000-8000-000000000001";
const last = (s: { messages: { text: string }[] }) => s.messages.at(-1)!.text;
const ids = (s: { choices: { id: string }[] }) => s.choices.map((c) => c.id);
const followups = () => fake.db.tables.followups ?? [];
const story = (sid: string, more = {}) => ({ id: sid, helper_id: null, kind: "story", field: "food", problem: "pricing", stage: "running",
  text_en: `Story ${sid}.`, text_ta: `கதை ${sid}.`, worked_count: 4, is_demo: false, approved: true, ...more });
beforeEach(() => { reset(); signIn(her); fakeAcceptOffer(); });

/** The worked example to "fix the price". */
async function toFix() {
  await join(post({ role: "founder", lang: "en" }));
  for (const words of ["I need a loan for my pickles", "yes", "Thanjavur"]) await typed(words);
  await tap("start"); await tap("jar");
  for (const n of ["90", "70", "9", "2400", "150"]) await typed(n);
  return tap("fix");
}
/** She tries story "a"; then 5 days pass. */
async function triesStory(more = {}, simulated = false) {
  await toFix();
  fake.db.tables.stories = [story("a", more), story("b", { worked_count: 1 })];
  await typed("no"); await tap("story");
  await tap("try");
  askDueFollowups(simulated);
}

test("trying a story writes one follow-up, due in 5 days", async () => {
  await toFix();
  fake.db.tables.stories = [story("a")];
  await typed("no");
  expect((await tap("try")).step).toBe("TRYING");
  expect(followups()).toHaveLength(1);
  expect(followups()[0]).toMatchObject({ founder_id: her, story_id: "a", status: "waiting" });
});

test("it worked: the story gains one, her new price gives the new sum, then done", async () => {
  await triesStory();
  let s = await tap("worked");
  expect([s.step, s.input, last(s)]).toEqual(["NEW_PRICE", "number", "That is good news. What price do you sell one jar for now?"]);
  expect(followups()[0]).toMatchObject({ status: "done", outcome: "worked" });
  expect(fake.db.tables.stories!.map((x) => x.worked_count)).toEqual([5, 1]);
  s = await typed("120");
  expect([s.step, last(s)]).toEqual(["DONE", "At 120 rupees for one jar, if you still sell 150 a month, you now make 3,750 rupees a month. Well done."]);
  expect(s.account).toMatchObject({ input: { pricePaise: 12000 }, result: { monthlyProfitPaise: 375_000 } });
  expect(fake.db.tables.checks).toHaveLength(2);
});

test("two taps at once: one counts", async () => {
  await triesStory();
  const taps = await Promise.all([1, 2].map(() => choose(post({ clientId: id(), choice: "worked" }))));
  expect(taps.filter((r) => r.status === 200)).toHaveLength(1);
  expect((await choose(post({ clientId: id(), choice: "worked" }))).status).toBe(400); // and a late third tap
  expect(fake.db.tables.stories![0]!.worked_count).toBe(5);
});

test("a simulated day 5 counts on a demo story, never on a real one", async () => {
  await triesStory({}, true);
  await tap("worked");
  expect(fake.db.tables.stories![0]!.worked_count).toBe(4);
  reset();
  await triesStory({ is_demo: true }, true);
  await tap("worked");
  expect(fake.db.tables.stories![0]!.worked_count).toBe(5);
});

test("it did not work: another story, never the same one, and a person is offered", async () => {
  await triesStory();
  const s = await typed("no");
  expect(s.step).toBe("STORY");
  expect(s.messages.at(-1).data.storyId).toBe("b");
  expect(ids(s)).toContain("person");
  expect(followups()[0]).toMatchObject({ status: "done", outcome: "failed" });
  expect(fake.db.tables.stories![0]!.worked_count).toBe(4);
});

test("not tried yet: the same follow-up waits 5 more days", async () => {
  await triesStory({}, true);
  expect((await tap("not_tried")).step).toBe("TRYING");
  expect(followups()).toHaveLength(1);
  expect(followups()[0]).toMatchObject({ status: "waiting", outcome: "not_tried", simulated: false });
  expect(Date.parse(followups()[0]!.due_at as string)).toBeGreaterThan(Date.now() + 4.9 * 86_400_000);
  askDueFollowups();
  await tap("worked");
  expect(fake.db.tables.stories![0]!.worked_count).toBe(5);
});

test("a spoken-style new price is read back, and a loss is said as a loss", async () => {
  await triesStory();
  await tap("worked");
  let s = await typed("about 80 rupees");
  expect([s.step, last(s)]).toEqual(["NEW_PRICE", "eighty rupees. Is that right?"]);
  s = await tap("yes");
  expect(last(s)).toBe("At 80 rupees for one jar, if you still sell 150 a month, you still lose 2,250 rupees a month.");
});

test("after a chat the follow-up names the helper, not an older story; with no numbers she goes straight to done", async () => {
  addHelper(helper);
  await toPersonYes(her);
  fake.db.tables.conversations!.find((c) => c.person_id === her)!.data = {
    ...(fake.db.tables.conversations!.find((c) => c.person_id === her)!.data as object), tried_story: "old" };
  await tap("yes");
  signIn(helper);
  await answer(post({ requestId: fake.db.tables.requests![0]!.id, accept: true }));
  signIn(her);
  await end(post({ report: false }));
  expect(followups()).toHaveLength(1);
  expect(followups()[0]).toMatchObject({ founder_id: her, helper_id: helper, story_id: null });
  expect(fake.db.tables.conversations!.find((c) => c.person_id === her)!.data).toMatchObject({ tried_story: null });
  askDueFollowups();
  const s = await tap("worked");
  expect([s.step, s.input, last(s)]).toEqual(["DONE", "none", "Thank you for telling me. I wish your business well."]);
});
