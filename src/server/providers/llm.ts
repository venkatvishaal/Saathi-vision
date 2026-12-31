import "server-only";
import OpenAI from "openai";
import { call, cap, fakeProviders, why, TIMEOUT_MS } from "./call";

/** Asks for one JSON object. Gemini first, then Groq. Null when both fail: the step then shows buttons. */
export async function askJson(system: string, user: string): Promise<unknown | null> {
  if (fakeProviders()) return fakeJson(user);
  const tries = [
    { name: "gemini", baseURL: "https://generativelanguage.googleapis.com/v1beta/openai/", key: "GEMINI_API_KEY", model: "GEMINI_MODEL", cap: cap("GEMINI_DAILY_CALLS", 400) },
    { name: "groq", baseURL: "https://api.groq.com/openai/v1", key: "GROQ_API_KEY", model: "GROQ_MODEL", cap: cap("GROQ_DAILY_CALLS", 80) },
  ];
  for (const p of tries) {
    try {
      const ai = new OpenAI({ baseURL: p.baseURL, apiKey: process.env[p.key], timeout: TIMEOUT_MS, maxRetries: 0 });
      const text = await call(p.name, 1, p.cap, async (signal) => {
        const reply = await ai.chat.completions.create({
          model: process.env[p.model]!, response_format: { type: "json_object" }, temperature: 0,
          messages: [{ role: "system", content: system }, { role: "user", content: user }],
        }, { signal });
        return reply.choices[0]?.message.content ?? "";
      });
      return JSON.parse(text);
    } catch (e) {
      console.warn(`llm ${p.name} skipped:`, why(e));
    }
  }
  return null;
}

// Fake: a few keywords, so typed runs move forward without spending quota.
const fakeFields: [RegExp, string][] = [
  [/pickle|ஊறுகாய்|snack|food|சமையல்|உணவு/i, "food"], [/tailor|தையல்|blouse/i, "tailoring"],
  [/farm|விவசாய/i, "farming"], [/shop|கடை/i, "retail"],
];
function fakeJson(user: string) {
  const words = user.match(/<words>([\s\S]*)<\/words>/)?.[1] ?? user;
  const digits = words.match(/-?\d+(\.\d+)?/)?.[0];
  return {
    intent: /^\s*(yes|ஆம்)(?![\p{L}\p{M}])/iu.test(words) ? "yes" : /^\s*(no|இல்லை)(?![\p{L}\p{M}])/iu.test(words) ? "no"
      : /person|someone|bank|வங்கி/iu.test(words) ? "ask_person" : "answer",
    number: digits === undefined ? null : Number(digits), field: fakeFields.find(([re]) => re.test(words))?.[1] ?? null,
    asked_for: /loan|கடன்/i.test(words) ? "money" : null, problem: /sell|விற்க/i.test(words) ? "customers" : null,
    is_local: null, place: null, summary_en: words.slice(0, 200),
  };
}
