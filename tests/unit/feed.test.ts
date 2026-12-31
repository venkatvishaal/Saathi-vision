import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { POST as join } from "@/app/api/join/route";
import { POST as say } from "@/app/api/say/route";
import { POST as choose } from "@/app/api/choose/route";
import { GET as state } from "@/app/api/state/route";

const her = "11111111-1111-4111-8111-111111111111";
const clientId = "22222222-2222-4222-8222-222222222222";
beforeEach(() => { reset(); signIn(her); });

test("a repeated clientId gives one message and one reply", async () => {
  expect((await join(post({ role: "founder", lang: "en" }))).status).toBe(200);
  const first = await (await say(post({ clientId, text: "My pickles do not sell" }))).json();
  const again = await (await say(post({ clientId, text: "My pickles do not sell" }))).json();
  expect(again.messages).toEqual(first.messages);
  const mine = fake.db.tables.messages!.filter((m) => m.who === "me");
  expect(mine).toHaveLength(1);
  expect(fake.db.tables.messages).toHaveLength(3); // hello, hers, the next question
  expect(first.step).toBe("FIELD");
});

test("joining twice sends hello once", async () => {
  await join(post({ role: "founder", lang: "ta" }));
  const s = await (await join(post({ role: "founder", lang: "ta" }))).json();
  expect(s.messages).toHaveLength(1);
  expect(s.messages[0].text).toMatch(/^வணக்கம்/);
  expect(s.messages[0].hasVoice).toBe(true);
});

test("no session gives 401 on every route", async () => {
  signIn(null);
  for (const res of [await join(post({ role: "founder", lang: "en" })), await say(post({ clientId, text: "hi" })),
    await choose(post({ clientId, choice: "food" })), await state(new Request("http://test/api/state"))]) {
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: "no_session" });
  }
});

test("signed in but never joined is still 401, and a bad body is 400", async () => {
  expect((await say(post({ clientId, text: "hi" }))).status).toBe(401);
  await join(post({ role: "founder", lang: "en" }));
  expect((await say(post({ clientId: "not-a-uuid", text: "hi" }))).status).toBe(400);
  expect((await join(post({ role: "helper", lang: "en" }))).status).toBe(400);
});

test("too many messages in a minute gives 429", async () => {
  await join(post({ role: "founder", lang: "en" }));
  fake.db.rpc.allow_action = () => false;
  const res = await say(post({ clientId, text: "hi" }));
  fake.db.rpc.allow_action = () => true;
  expect(res.status).toBe(429);
});
