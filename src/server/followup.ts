import "server-only";
import { db } from "./db";
import type { Day5 } from "./steps";

const must = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

/** She will try something: the cron asks her in 5 days (the due_at default in the core migration). */
export async function addFollowup(founderId: string, tried: { story_id?: string | null; helper_id?: string }) {
  must(await db.from("followups").insert({ founder_id: founderId, ...tried }));
}

/** Her day 5 answer. Only a question still open can be closed, so a second tap changes nothing. */
export async function closeFollowup(founderId: string, { followupId, outcome }: { followupId: unknown; outcome: Day5 }) {
  const change = outcome === "not_tried"
    ? { status: "waiting", outcome, simulated: false, due_at: new Date(Date.now() + 5 * 86_400_000).toISOString() } // ask again
    : { status: "done", outcome };
  const { data } = must(await db.from("followups").update(change).eq("id", followupId).eq("founder_id", founderId).eq("status", "asked")
    .select("story_id, simulated"));
  const closed = data?.[0];
  if (closed?.story_id && outcome === "worked") await addWorked(closed.story_id as string, closed.simulated as boolean);
}

/** One more founder it worked for. A simulated day 5 counts only on a demo story, never on a real founder's. */
async function addWorked(storyId: string, simulated: boolean) {
  for (let tries = 0; tries < 5; tries++) {
    const { data: s } = must(await db.from("stories").select("worked_count, is_demo").eq("id", storyId).maybeSingle());
    if (!s || (simulated && !s.is_demo)) return;
    // Written only if the count is still the one just read, so two founders at once are both counted.
    const saved = must(await db.from("stories").update({ worked_count: s.worked_count + 1 }).eq("id", storyId).eq("worked_count", s.worked_count).select("id"));
    if (saved.data?.length) return;
  }
  console.warn("story count not updated after 5 tries:", storyId);
}
