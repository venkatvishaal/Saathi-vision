import { fake, reset } from "./setup";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { toText, toVoice } from "@/server/providers/speech";
import { askJson } from "@/server/providers/llm";

const spent: string[] = [];
beforeEach(() => {
  reset(); spent.length = 0;
  vi.stubEnv("PROVIDERS", "real");
  for (const k of ["GEMINI_API_KEY", "GROQ_API_KEY", "GEMINI_MODEL", "GROQ_MODEL", "SARVAM_API_KEY"]) vi.stubEnv(k, "test");
  fake.db.rpc.spend = (a) => (spent.push(a.p_provider as string), true);
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

const clip = new Blob(["x"], { type: "audio/webm" });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

test("429 is retried once, then speech to text gives null so she is asked to type", async () => {
  const fetch = vi.fn(async () => json({ error: "rate" }, 429));
  vi.stubGlobal("fetch", fetch);
  expect(await toText(clip, "ta")).toBeNull();
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(spent).toEqual(["sarvam", "sarvam"]); // spend() before each call
});

test("a call that hangs is cut at 12 seconds, retried once, then falls back", async () => {
  const timeout = vi.spyOn(AbortSignal, "timeout").mockImplementation(() => {
    const c = new AbortController(); setTimeout(() => c.abort(new DOMException("timeout", "TimeoutError")), 5); return c.signal;
  });
  const fetch = vi.fn((_url: string, init: RequestInit) => new Promise<Response>((_, bad) =>
    init.signal!.addEventListener("abort", () => bad(init.signal!.reason))));
  vi.stubGlobal("fetch", fetch);
  expect(await toVoice("வணக்கம்", "ta")).toBeNull();
  expect(timeout).toHaveBeenCalledWith(12_000);
  expect(fetch).toHaveBeenCalledTimes(2);
});

test("the daily stop means no call at all", async () => {
  fake.db.rpc.spend = () => false;
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  expect(await toText(clip, "en")).toBeNull();
  expect(await toVoice("hello", "en")).toBeNull();
  expect(await askJson("sys", "<words>hi</words>")).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});

test("Gemini 429 falls back to Groq", async () => {
  const fetch = vi.fn(async (url: string | URL | Request) => String(url instanceof Request ? url.url : url).includes("googleapis")
    ? json({ error: { message: "quota" } }, 429)
    : json({ id: "1", object: "chat.completion", created: 0, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: '{"intent":"answer"}' } }] }));
  vi.stubGlobal("fetch", fetch);
  expect(await askJson("sys", "<words>hi</words>")).toEqual({ intent: "answer" });
  expect(spent).toEqual(["gemini", "gemini", "groq"]);
});

test("speech works when Sarvam answers", async () => {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => url.endsWith("speech-to-text")
    ? json({ transcript: " ஊறுகாய் விற்கவில்லை " }) : json({ audios: [Buffer.from("mp3").toString("base64")] })));
  expect(await toText(clip, "ta")).toBe("ஊறுகாய் விற்கவில்லை");
  expect(Buffer.from((await toVoice("hi", "en"))!).toString()).toBe("mp3");
});

test("Tamil speech is sent with the business words to expect, English without", async () => {
  const fetch = vi.fn(async (_url: string, _init: RequestInit) => json({ transcript: "ok" }));
  vi.stubGlobal("fetch", fetch);
  await toText(clip, "ta");
  await toText(clip, "en");
  const [ta, en] = fetch.mock.calls.map(([, init]) => (init.body as FormData).get("keyterms"));
  expect(JSON.parse(ta as string)).toContain("ஊறுகாய்");
  expect(en).toBeNull();
});
