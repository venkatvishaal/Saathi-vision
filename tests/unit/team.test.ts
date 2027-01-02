import { post, fake, reset, signIn } from "./setup";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as answer } from "@/app/api/helper/answer/route";
import { POST as day5 } from "@/app/api/team/day5/route";
import { POST as helper } from "@/app/api/team/helper/route";
import { POST as restart } from "@/app/api/team/reset/route";
import { GET as teamState } from "@/app/api/team/state/route";
import { POST as story } from "@/app/api/team/story/route";
import { addHelper, askDueFollowups, fakeAcceptOffer, tap, toPersonYes } from "./flow";

const her = "11111111-1111-4111-8111-111111111111", h1 = "aaaaaaaa-0000-4000-8000-000000000001", s1 = "bbbbbbbb-0000-4000-8000-000000000001";
const TOKEN = "a-long-team-token-for-tests";
const team = (body: unknown, token: string | null = TOKEN) => {
  const req = post(body);
  if (token !== null) req.headers.set("x-team-token", token);
  return req;
};
const convo = (who: string) => fake.db.tables.conversations!.find((c) => c.person_id === who)!;
beforeEach(() => { reset(); fakeAcceptOffer(); vi.stubEnv("TEAM_TOKEN", TOKEN);
  fake.db.rpc.ask_due_followups = () => (askDueFollowups(fake.db.tables.followups!.some((f) => f.simulated)), 1); });
afterEach(() => vi.unstubAllEnvs());

test("a wrong, short or missing token gives 401 on every team route, and so does an unset one", async () => {
  const routes = [day5, helper, restart, story, teamState];
  for (const token of ["a-long-team-token-for-tesT", "short", "", null]) for (const r of routes) {
    const res = await r(team({ founderId: her }, token));
    expect([res.status, await res.json()]).toEqual([401, { error: "no_session" }]);
  }
  vi.stubEnv("TEAM_TOKEN", "");
  for (const r of routes) expect((await r(team({}, ""))).status).toBe(401);
});

test("day 5 is jumped for her alone, marked simulated; with nothing waiting it is refused", async () => {
  addHelper(h1);
  await toPersonYes(her);
  expect((await day5(team({ founderId: her }))).status).toBe(409);
  fake.db.tables.followups = [{ id: "f1", founder_id: her, status: "waiting", story_id: null }];
  const res = await day5(team({ founderId: her }));
  expect([res.status, await res.json()]).toEqual([200, { ok: true, simulated: true }]);
  expect(fake.db.tables.followups[0]).toMatchObject({ status: "asked", simulated: true });
  expect(convo(her).step).toBe("DAY5");
});

test("a story is approved only as a demo or with its teller's recorded yes", async () => {
  const body = { id: s1, approved: true, textEn: "I raised my price.", textTa: "விலையை உயர்த்தினேன்." };
  fake.db.tables.stories = [{ id: s1, is_demo: false, approved: false }];
  expect((await story(team(body))).status).toBe(400);
  expect(fake.db.tables.stories[0]!.approved).toBe(false);
  fake.db.tables.consents = [{ id: 1, person_id: h1, purpose: "share_story", ref_id: s1, granted: true }];
  expect((await story(team(body))).status).toBe(200);
  expect(fake.db.tables.stories[0]).toMatchObject({ approved: true, text_en: body.textEn, text_ta: body.textTa });
  fake.db.tables.consents = [];
  expect((await story(team({ ...body, approved: false }))).status).toBe(200); // taking one down needs no yes
  fake.db.tables.stories = [{ id: s1, is_demo: true, approved: false }];
  expect((await story(team(body))).status).toBe(200);
});

test("reset frees a founder who is in a chat, and her helper too; her messages stay", async () => {
  addHelper(h1);
  await toPersonYes(her);
  await tap("yes");
  signIn(h1);
  await answer(post({ requestId: fake.db.tables.requests![0]!.id, accept: true }));
  fake.db.tables.followups = [{ id: "f1", founder_id: her, status: "waiting" }];
  const before = fake.db.tables.messages!.filter((m) => m.feed_id === her).length;
  expect((await restart(team({ founderId: her }))).status).toBe(200);
  expect(convo(her)).toMatchObject({ step: "PROBLEM", data: {} });
  expect(convo(h1)).toMatchObject({ step: "H_WAITING", data: { chat_id: null } });
  expect(fake.db.tables.requests![0]!.status).toBe("closed");
  expect(fake.db.tables.chats![0]!.ended_at).not.toBeNull();
  expect(fake.db.tables.followups).toEqual([]);
  expect(fake.db.tables.messages!.filter((m) => m.feed_id === her)).toHaveLength(before + 1);
  expect((await restart(team({ founderId: h1 }))).status).toBe(400); // a helper is not a founder
});

test("reset withdraws a request nobody has answered", async () => {
  addHelper(h1);
  await toPersonYes(her);
  await tap("yes");
  expect((await restart(team({ founderId: her }))).status).toBe(200);
  expect([fake.db.tables.requests![0]!.status, fake.db.tables.offers![0]!.status]).toEqual(["closed", "late"]);
});
