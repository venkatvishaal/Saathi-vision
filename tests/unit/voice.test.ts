import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test, vi } from "vitest";
import { POST as join } from "@/app/api/join/route";
import { POST as voice } from "@/app/api/voice/route";
import { GET as audio } from "@/app/api/audio/[messageId]/route";

const her = "11111111-1111-4111-8111-111111111111", other = "33333333-3333-4333-8333-333333333333";
const clientId = "22222222-2222-4222-8222-222222222222";
beforeEach(async () => { reset(); signIn(her); await join(post({ role: "founder", lang: "ta" })); });

const send = (file: Blob, id = clientId) => {
  const form = new FormData();
  form.append("clientId", id);
  form.append("audio", file, "clip");
  return voice(new Request("http://test/api/voice", { method: "POST", body: form }));
};
const play = (id: number) => audio(new Request(`http://test/api/audio/${id}`), { params: Promise.resolve({ messageId: String(id) }) });

test("a spoken problem is stored, heard and answered", async () => {
  const res = await send(new Blob(["என் ஊறுகாய் விற்கவில்லை"], { type: "audio/webm;codecs=opus" }));
  expect(res.status).toBe(200);
  const s = await res.json();
  expect(s.messages.map((m: { who: string }) => m.who)).toEqual(["saathi", "me", "saathi"]);
  expect(s.messages[1].text).toBe("என் ஊறுகாய் விற்கவில்லை");
  expect(s.messages[1].hasVoice).toBe(true);
  expect([...fake.db.files.keys()]).toEqual([`voice/${her}/${clientId}.webm`]);
  expect((await send(new Blob(["again"], { type: "audio/webm" }))).status).toBe(200); // retry: no copy
  expect(fake.db.tables.messages!.filter((m) => m.who === "me")).toHaveLength(1);
});

test("a PDF gives 400, an empty or huge file is refused", async () => {
  expect((await send(new Blob(["%PDF-1.7"], { type: "application/pdf" }))).status).toBe(400);
  expect((await send(new Blob([], { type: "audio/webm" }))).status).toBe(400);
  const big = await send(new Blob([new Uint8Array(4_000_001)], { type: "audio/webm" }));
  expect(big.status).toBe(413);
  expect(fake.db.files.size).toBe(0);
});

test("her own audio: a 60 second link; another person's audio: 403", async () => {
  await send(new Blob(["hello"], { type: "audio/webm" }));
  const mine = fake.db.tables.messages!.find((m) => m.who === "me")!.id as number;
  const res = await play(mine);
  expect(res.status).toBe(302);
  expect(res.headers.get("location")).toMatch(/\.webm\?expires=60$/);
  signIn(other);
  await join(post({ role: "founder", lang: "en" }));
  const stolen = await play(mine);
  expect(stolen.status).toBe(403);
  expect(await stolen.json()).toEqual({ error: "not_yours" });
});

test("Saathi's line is spoken once into tts/ and reused", async () => {
  const hello = fake.db.tables.messages![0]!.id as number;
  expect((await play(hello)).status).toBe(302);
  expect((await play(hello)).headers.get("location")).toMatch(/\/tts\/ta\/[0-9a-f]{32}\.wav\?expires=60$/);
  expect([...fake.db.files.keys()].filter((k) => k.includes("/tts/"))).toHaveLength(1);
});

test("speech down: 503 so the page asks her to type", async () => {
  vi.stubEnv("PROVIDERS", "real");
  fake.db.rpc.spend = () => false;
  const res = await send(new Blob(["x"], { type: "audio/webm" }));
  const hello = await play(fake.db.tables.messages![0]!.id as number);
  vi.unstubAllEnvs(); fake.db.rpc.spend = () => true;
  expect(res.status).toBe(503);
  expect(await res.json()).toEqual({ error: "voice_unavailable" });
  expect(hello.status).toBe(503);
});
