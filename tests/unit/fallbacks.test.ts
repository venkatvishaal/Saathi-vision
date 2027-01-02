// "When something fails" in docs/ARCHITECTURE.md, the rows the server decides. The screen's rows are in tests/e2e/fallbacks.spec.ts.
import { post, fake, reset, signIn } from "./setup";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { POST as join } from "@/app/api/join/route";
import { translate } from "@/server/providers/speech";
import { tap, typed } from "./flow";

const her = "11111111-1111-4111-8111-111111111111";
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
const keys = () => fake.db.tables.messages!.filter((m) => m.who === "saathi").map((m) => m.text_key);
const real = () => {
  vi.stubEnv("PROVIDERS", "real");
  for (const k of ["GEMINI_API_KEY", "GROQ_API_KEY", "GEMINI_MODEL", "GROQ_MODEL", "SARVAM_API_KEY"]) vi.stubEnv(k, "test");
};
beforeEach(async () => { reset(); signIn(her); await join(post({ role: "founder", lang: "en" })); vi.spyOn(console, "warn").mockImplementation(() => {}); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

test("Gemini and Groq both down: she gets the question again, with buttons, and can go on", async () => {
  real();
  const fetch = vi.fn(async () => json({ error: { message: "quota" } }, 429));
  vi.stubGlobal("fetch", fetch);
  let s = await typed("I make pickles and they do not sell");
  expect([s.step, s.choices.length]).toEqual(["FIELD", 13]);
  s = await typed("well, pickles"); // still down: the same question
  expect([s.step, s.choices.length, keys().at(-1)]).toEqual(["FIELD", 13, "pick_field"]);
  expect(fetch).toHaveBeenCalledTimes(8); // two messages, two providers, two tries each
  await tap("food"); await typed("Madurai"); await tap("start");
  expect((await tap("jar")).step).toBe("PRICE"); // taps and digits need no AI
  expect((await typed("90")).step).toBe("MATERIAL");
  expect(fetch).toHaveBeenCalledTimes(8);
});

test("Sarvam's translation down: Gemini translates; that down too: null, so the original goes out marked", async () => {
  real();
  const asked: string[] = [];
  let gemini = true;
  vi.stubGlobal("fetch", vi.fn(async (url: string | URL | Request) => {
    const u = String(url instanceof Request ? url.url : url);
    asked.push(new URL(u).hostname);
    return u.includes("googleapis") && gemini
      ? json({ id: "1", object: "chat.completion", created: 0, model: "m", choices: [{ index: 0, finish_reason: "stop", message: { role: "assistant", content: '{"text":"What price?"}' } }] })
      : json({ error: { message: "down" } }, 500);
  }));
  expect(await translate("என்ன விலை?", "ta", "en")).toBe("What price?");
  expect(asked).toEqual(["api.sarvam.ai", "api.sarvam.ai", "generativelanguage.googleapis.com"]);
  gemini = false;
  expect(await translate("என்ன விலை?", "ta", "en")).toBeNull();
});

test("bad input: 'abc' as a price gets the price question again, and nothing is saved", async () => {
  for (const words of ["I make pickles", "yes", "Madurai"]) await typed(words);
  await tap("start"); await tap("jar");
  const s = await typed("abc");
  expect([s.step, s.messages.at(-1).text]).toEqual(["PRICE", "What price do you sell one jar for?"]);
  expect(keys().slice(-2)).toEqual(["say_number", "ask_price"]);
  expect((fake.db.tables.conversations![0]!.data as Record<string, unknown>).numbers).toEqual({});
});
