import { post, fake, reset, signIn } from "./setup";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as answer } from "@/app/api/helper/answer/route";
import { GET as audio } from "@/app/api/audio/[messageId]/route";
import { GET as tidy } from "@/app/api/cron/tidy/route";
import { POST as deleteMe } from "@/app/api/delete-me/route";
import { POST as voice } from "@/app/api/voice/route";
import { addHelper, fakeAcceptOffer, id, tap, toPersonYes, typed } from "./flow";

const her = "11111111-1111-4111-8111-111111111111", h1 = "aaaaaaaa-0000-4000-8000-000000000001";
const SECRET = "a-long-cron-secret-for-tests";
const paths = () => [...fake.db.files.keys()];
const convo = (who: string) => fake.db.tables.conversations!.find((c) => c.person_id === who);
beforeEach(() => { reset(); fakeAcceptOffer(); vi.stubEnv("CRON_SECRET", SECRET); });
afterEach(() => vi.unstubAllEnvs());

/** A Tamil founder and an English helper in an open chat. She sends a recording, and he plays it in English. */
async function chatting() {
  addHelper(h1);
  await toPersonYes(her, "ta");
  await tap("yes");
  signIn(h1);
  await answer(post({ requestId: fake.db.tables.requests![0]!.id, accept: true }));
  signIn(her);
  const form = new FormData();
  form.append("clientId", id());
  form.append("audio", new Blob(["விலை என்ன"], { type: "audio/webm" }), "clip");
  await voice(new Request("http://test/api/voice", { method: "POST", body: form }));
  signIn(h1);
  const note = fake.db.tables.messages!.findLast((m) => m.feed_id === h1 && m.who === "other")!;
  await audio(new Request("http://test"), { params: Promise.resolve({ messageId: String(note.id) }) });
  expect(paths().some((p) => p.startsWith(`voice/${her}/`))).toBe(true);
  expect(paths()).toContain(`voice/${h1}/note-${note.id}.wav`);
}

test("delete everything, in the middle of a chat: rows and voice files go, and the helper is free again", async () => {
  await chatting();
  fake.db.files.set(`voice/${h1}/own.webm`, new Blob(["his"]));
  signIn(her);
  expect(await (await deleteMe()).json()).toEqual({ ok: true });
  for (const [name, rows] of Object.entries(fake.db.tables)) expect(JSON.stringify(rows), name).not.toContain(her);
  expect(paths().filter((p) => !p.includes("/tts/"))).toEqual([`voice/${h1}/own.webm`]); // hers and the spoken copy are gone
  expect(convo(h1)).toMatchObject({ step: "H_WAITING", data: { chat_id: null } });
  expect(fake.db.tables.messages!.findLast((m) => m.feed_id === h1)!.text_key).toBe("chat_ended");
});

test("a helper who deletes takes her stories with her, and the founder can ask again", async () => {
  await chatting();
  fake.db.tables.stories = [{ id: "s1", helper_id: h1, approved: true }, { id: "s2", helper_id: null, approved: true }];
  expect((await deleteMe()).status).toBe(200);
  expect(fake.db.tables.stories!.map((s) => s.id)).toEqual(["s2"]);
  signIn(her);
  expect(convo(her)!.step).toBe("NOBODY_FREE");
  expect((await typed("no")).step).toBe("STORY");
});

test("no session cannot delete anyone", async () => {
  signIn(null);
  expect((await deleteMe()).status).toBe(401);
});

test("the daily tidy removes people's voice files after 48 hours and keeps Saathi's own lines", async () => {
  const call = (auth?: string) => tidy(new Request("http://test/api/cron/tidy", { headers: auth ? { authorization: auth } : {} }));
  for (const bad of [undefined, "Bearer wrong", "Bearer a-long-cron-secret-for-tesT"]) expect((await call(bad)).status).toBe(401);
  const old = new Date(Date.now() - 49 * 3_600_000).toISOString(), now = new Date().toISOString();
  for (const [path, at] of [[`voice/${her}/old.webm`, old], [`voice/${her}/new.webm`, now], ["voice/tts/ta/line.mp3", old]] as const) {
    fake.db.files.set(path, new Blob(["x"])); fake.db.madeAt.set(path, at);
  }
  fake.db.tables.messages = [{ id: 1, feed_id: her, voice_path: `${her}/old.webm`, created_at: old }, { id: 2, feed_id: her, voice_path: `${her}/new.webm`, created_at: now }];
  expect(await (await call(`Bearer ${SECRET}`)).json()).toEqual({ deleted: 1 });
  expect(paths()).toEqual([`voice/${her}/new.webm`, "voice/tts/ta/line.mp3"]);
  expect(fake.db.tables.messages!.map((m) => m.voice_path)).toEqual([null, `${her}/new.webm`]);
});
