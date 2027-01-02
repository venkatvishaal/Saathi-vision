import { fake, post, reset, signIn } from "./setup";
import { beforeEach, expect, test, vi } from "vitest";
import { POST as join } from "@/app/api/join/route";
import { POST as profile } from "@/app/api/helper/profile/route";
import { POST as share } from "@/app/api/share/route";
import { GET as team } from "@/app/api/team/state/route";
import * as llm from "@/server/providers/llm";
import { HelperKind } from "@/contracts";

const h = "aaaaaaaa-0000-4000-8000-000000000001", her = "11111111-1111-4111-8111-111111111111";
const text = "I sold pickles for 10 years and raised my price without losing buyers";
const asHelper = (more = {}) => join(post({ role: "helper", lang: "en", displayName: "Kavitha", workKind: "founder", field: "food", district: "Dubai",
  state: "Dubai", country: "UAE", years: 10, ...more }));
const me = () => fake.db.tables.people!.find((p) => p.id === h)!;
const good = { do: "save", text, workKind: "founder", sectors: ["food", "retail"], solved: ["pricing"], share: false };
beforeEach(() => { reset(); signIn(h); vi.restoreAllMocks(); });

test("every kind can join, with a typed profession, role and country", async () => {
  for (const workKind of HelperKind.options) {
    const s = await (await asHelper({ workKind, profession: workKind === "other" ? "Food inspector" : null, rolePlayed: "Owner" })).json();
    expect(s.profile).toMatchObject({ workKind, rolePlayed: "Owner", profession: workKind === "other" ? "Food inspector" : null });
    expect(me()).toMatchObject({ country: "UAE", verified: false });
  }
  expect((await asHelper({ workKind: "wizard" })).status).toBe(400);
});

test("read: labels outside our lists are dropped, and nothing is saved", async () => {
  await asHelper();
  const ai = vi.spyOn(llm, "askJson").mockResolvedValue({ kind: "king", sectors: ["food", "space", "food"], solved: ["pricing", "verified"] });
  const res = await profile(post({ do: "read", text: `${text}. Call 98765 43210, Kavitha` }));
  expect(await res.json()).toEqual({ kind: null, sectors: ["food"], solved: ["pricing"] });
  expect(ai.mock.calls[0]![1]).not.toMatch(/98765|Kavitha/);
  expect(me().experience ?? null).toBeNull();
  ai.mockResolvedValue(null); // the AI is down: she ticks them herself
  expect(await (await profile(post({ do: "read", text }))).json()).toEqual({ kind: null, sectors: [], solved: [] });
});

test("save: a change after the phone check needs a new check, and a story is kept only with a yes, once", async () => {
  await asHelper();
  Object.assign(me(), { verified: true, free_until: "2099-01-01" });
  const s = await (await profile(post(good))).json();
  expect(s.profile).toMatchObject({ sectors: ["food", "retail"], solved: ["pricing"], experience: text });
  expect(me()).toMatchObject({ verified: false, free_until: null });
  expect(fake.db.tables.stories ?? []).toHaveLength(0);
  await profile(post({ ...good, share: true })); await profile(post({ ...good, share: true }));
  expect(fake.db.tables.stories).toHaveLength(1);
  expect(fake.db.tables.stories![0]).toMatchObject({ helper_id: h, field: "food", problem: "pricing", approved: false, teller_name: null });
  expect(fake.db.tables.consents!.filter((c) => c.purpose === "share_story")).toHaveLength(1);
  expect((await profile(post({ ...good, solved: ["magic"] }))).status).toBe(400);
});

test("a long experience is read and kept whole; its story keeps the whole sentences that fit", async () => {
  await asHelper();
  const long = "We raised our price and kept our buyers. ".repeat(60).trim(); // over 2,400 characters
  const ai = vi.spyOn(llm, "askJson").mockResolvedValue({ kind: null, sectors: ["food"], solved: ["pricing"] });
  expect((await profile(post({ do: "read", text: long }))).status).toBe(200);
  expect(ai.mock.calls[0]![1]).toContain(long);
  expect((await profile(post({ ...good, text: long, share: true }))).status).toBe(200);
  expect(me().experience).toBe(long);
  const told = fake.db.tables.stories![0]!.text_en as string;
  expect(told.length).toBeGreaterThan(500);
  expect(told.length).toBeLessThanOrEqual(600);
  expect(told).toMatch(/kept our buyers\.$/);
});

test("only a helper has a profile, and a founder shares only after it worked", async () => {
  signIn(her);
  await join(post({ role: "founder", lang: "en" }));
  expect((await profile(post(good))).status).toBe(403);
  const mine = { kind: "story", field: "food", problem: "pricing", stage: "running", text, useName: false };
  expect((await share(post(mine))).status).toBe(403);
  fake.db.tables.followups = [{ founder_id: her, outcome: "failed", simulated: false }];
  expect((await share(post(mine))).status).toBe(403);
  fake.db.tables.followups.push({ founder_id: her, outcome: "worked", simulated: true });
  expect((await share(post(mine))).status).toBe(200);
  expect(fake.db.tables.stories![0]).toMatchObject({ helper_id: her, approved: false, is_demo: true }); // a skipped day 5 is a demo
  fake.db.tables.followups.push({ founder_id: her, outcome: "worked", simulated: false });
  await share(post({ ...mine, text: `${text} again` }));
  expect(fake.db.tables.stories![1]).toMatchObject({ is_demo: false });
});

test("the team sees what it is checking", async () => {
  await asHelper(); await profile(post(good));
  vi.stubEnv("TEAM_TOKEN", "a-long-test-token-123");
  const s = await (await team(new Request("http://test", { headers: { "x-team-token": "a-long-test-token-123" } }))).json();
  expect(s.helpers?.[0] ?? s).toMatchObject({ country: "UAE", years: 10, profile: { solved: ["pricing"], experience: text } });
  vi.unstubAllEnvs();
});
