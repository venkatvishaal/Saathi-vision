// Load test: many founders at once, from hello to the real cause. See docs/TESTING.md. The server must run with PROVIDERS=fake.
// Run: npx tsx --env-file=.env.local --conditions=react-server tests/load/run.ts https://preview-address [founders, default 50]
// The server must use the same Supabase project as .env.local. Test people are made first and deleted at the end.
import { randomBytes, randomUUID } from "node:crypto";
import { createServerClient } from "@supabase/ssr";
import { db } from "@/server/db";

const base = process.argv[2]?.replace(/\/$/, ""), count = Number(process.argv[3] ?? 50);
if (!base || !Number.isInteger(count) || count < 1 || count > 50) throw new Error("usage: run.ts <address> [1 to 50 founders]");
const PAUSE_MS = 2_000; // between her answers; a real person is slower
// Lets this test through the login Vercel puts on previews. The key is made in Vercel, Deployment Protection.
const key = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const bypass: Record<string, string> = key ? { "x-vercel-protection-bypass": key } : {};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

interface Founder { id: string; cookie: string }
interface Hit { path: string; ms: number; status: number }
const made: string[] = [], hits: Hit[] = [];

async function makeFounder(): Promise<Founder> {
  const email = `load-${randomUUID()}@example.com`, password = randomBytes(24).toString("base64url");
  const { data, error } = await db.auth.admin.createUser({ email, password, email_confirm: true });
  if (error) throw error;
  made.push(data.user.id);
  const jar = new Map<string, string>();
  const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (list) => { for (const c of list) jar.set(c.name, c.value); } },
  });
  // Sign-ins are limited per network address, so wait and try again when told to.
  for (let tries = 0; ; tries++) {
    const { error: e } = await auth.auth.signInWithPassword({ email, password });
    if (!e) break;
    if (e.status !== 429 || tries >= 12) throw e;
    console.log("sign-in limit reached, waiting 30 s");
    await wait(30_000);
  }
  return { id: data.user.id, cookie: [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; ") };
}

async function send(f: Founder, path: string, body?: object, record = true): Promise<{ step?: string }> {
  const started = performance.now();
  let status = 0, reply: { step?: string } = {};
  try {
    const res = await fetch(`${base}/api/${path}`, { method: body ? "POST" : "GET", signal: AbortSignal.timeout(30_000),
      headers: { cookie: f.cookie, "content-type": "application/json", ...bypass }, body: body && JSON.stringify(body) });
    status = res.status;
    reply = await res.json();
  } catch { status ||= 0; } // 0: no answer, counted as a failure below
  if (record) hits.push({ path, ms: performance.now() - started, status });
  return reply;
}

/** The worked example in docs/API.md, which ends in a loss of Rs 5. */
const answers: ["say" | "choose", string][] = [["say", "I need a loan for my pickles"], ["choose", "yes"], ["say", "Madurai"],
  ["choose", "start"], ["choose", "jar"], ["say", "90"], ["say", "70"], ["say", "9"], ["say", "2400"], ["say", "150"]];
const turn = (f: Founder, [path, words]: (typeof answers)[number], record = true) =>
  send(f, path, { clientId: randomUUID(), ...(path === "say" ? { text: words } : { choice: words }) }, record);

async function session(f: Founder): Promise<string | undefined> {
  await wait(Math.random() * PAUSE_MS); // people never tap in the same millisecond
  await send(f, "state");
  let last: { step?: string } = {};
  for (const a of answers) { last = await turn(f, a); await wait(PAUSE_MS); }
  return last.step;
}

const spent = async () => {
  const { data, error } = await db.from("usage_daily").select("units").eq("day", new Date().toISOString().slice(0, 10));
  if (error) throw error;
  return data.reduce((sum, r) => sum + Number(r.units), 0);
};
const at = (sorted: number[], share: number) => Math.round(sorted[Math.max(0, Math.ceil(sorted.length * share) - 1)] ?? 0);

async function main() {
  try {
    const founders: Founder[] = [];
    for (let i = 0; i < count; i += 5) { // a few at a time, to stay gentle on the sign-in service
      const batch = await Promise.allSettled(Array.from({ length: Math.min(5, count - i) }, makeFounder)); // settle all, so none is missed by the clean-up
      for (const b of batch) { if (b.status === "rejected") throw b.reason; founders.push(b.value); }
    }
    console.log(`${founders.length} test founders signed in`);

    // One probe: the server must know these people, and must not spend real AI quota.
    const before = await spent(), probe = founders[0]!;
    await send(probe, "join", { role: "founder", lang: "en" }, false);
    const first = await turn(probe, answers[0]!, false);
    if (first.step !== "FIELD") throw new Error(`the probe did not get through: ${JSON.stringify(first).slice(0, 200)}`);
    if ((await spent()) !== before) throw new Error("the server spends real AI quota. Use one with PROVIDERS=fake");
    await db.from("conversations").update({ step: "PROBLEM", data: {} }).eq("person_id", probe.id).throwOnError();

    await Promise.all(founders.slice(1).map((f) => send(f, "join", { role: "founder", lang: "en" })));
    const started = performance.now();
    const ends = await Promise.all(founders.map(session));
    const seconds = (performance.now() - started) / 1000;

    const show = (name: string, list: Hit[]) => {
      const ms = list.map((h) => h.ms).sort((a, b) => a - b);
      return { request: name, count: list.length, "middle ms": at(ms, 0.5), "slowest 5% from ms": at(ms, 0.95), "max ms": at(ms, 1),
        failed: list.filter((h) => h.status !== 200).length };
    };
    console.table([...new Set(hits.map((h) => h.path))].map((p) => show(p, hits.filter((h) => h.path === p))).concat(show("all", hits)));
    const reached = ends.filter((s) => s === "CAUSE").length, all = show("all", hits);
    console.log(`${reached} of ${count} founders reached their cause in ${seconds.toFixed(0)} s, ${PAUSE_MS / 1000} s between answers, fake AI, ${base}`);
    const pass = reached === count && all.failed === 0 && all["slowest 5% from ms"] < 1_500;
    console.log(`${pass ? "PASS" : "FAIL"} target: no failures, and 95% of requests under 1,500 ms`);
    process.exitCode = pass ? 0 : 1;
  } finally {
    // Only the accounts this run made. Their rows go with them.
    let left = 0;
    for (let i = 0; i < made.length; i += 5) await Promise.all(made.slice(i, i + 5).map(async (id) => {
      const { error } = await db.auth.admin.deleteUser(id);
      if (error) { left++; console.error(`not deleted: ${id}`, error.message); }
    }));
    console.log(`${made.length - left} of ${made.length} test people deleted`);
  }
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
