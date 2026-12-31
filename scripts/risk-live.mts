// Risk test: a message for A reaches only A's private channel; B is refused.
// Run: npx tsx --env-file=.env.local --conditions=react-server scripts/risk-live.mts
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { db } from "../src/server/db.ts";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!;
const person = () => createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

async function signIn(c: SupabaseClient) {
  const { data, error } = await c.auth.signInAnonymously();
  if (error || !data.user) throw new Error(`sign in: ${error?.message}`);
  await c.realtime.setAuth(data.session!.access_token);
  return data.user.id;
}

// Joins `feed:{topic}` as this person; resolves with the join status and any message ids heard.
function listen(c: SupabaseClient, topic: string) {
  const heard: unknown[] = [];
  const joined = new Promise<string>((resolve) => {
    c.channel(`feed:${topic}`, { config: { private: true } })
      .on("broadcast", { event: "message" }, (m) => heard.push(m.payload))
      .subscribe((status, err) => {
        if (status !== "CLOSED") resolve(err ? `${status}: ${err.message}` : status);
      });
  });
  return { joined, heard };
}

const a = person(), b = person();
const ids: string[] = [];
let ok = true;
try {
  const idA = await signIn(a), idB = await signIn(b);
  ids.push(idA, idB);
  const { error } = await db.from("people").insert([idA, idB].map((id) => ({ id, role: "founder", lang: "ta", is_demo: true })));
  if (error) throw new Error(`people insert: ${error.message}`);

  const onA = listen(a, idA), onB = listen(b, idA);
  console.log("A joins feed:A ->", await onA.joined);
  console.log("B joins feed:A ->", await onB.joined);

  const { data: msg, error: e2 } = await db.from("messages")
    .insert({ feed_id: idA, who: "saathi", kind: "notice", text_key: "risk_test" }).select("id").single();
  if (e2) throw new Error(`message insert: ${e2.message}`);
  console.log("server inserted message id", msg.id);

  await new Promise((r) => setTimeout(r, 5000));
  console.log("A heard:", JSON.stringify(onA.heard));
  console.log("B heard:", JSON.stringify(onB.heard));

  const aGot = onA.heard.some((p) => (p as { id?: number }).id === msg.id);
  const bRefused = onB.heard.length === 0 && (await onB.joined) !== "SUBSCRIBED";
  console.log(aGot ? "PASS A hears own private feed" : "FAIL A did not hear the message");
  console.log(bRefused ? "PASS B is refused on A's feed" : "FAIL B was not refused");
  ok = aGot && bRefused;
} catch (e) {
  console.log("FAIL", (e as Error).message);
  ok = false;
} finally {
  await a.removeAllChannels(); await b.removeAllChannels();
  for (const id of ids) await db.auth.admin.deleteUser(id); // cascades to people and messages
  console.log(`cleaned up ${ids.length} test users`);
}
process.exit(ok ? 0 : 1);
