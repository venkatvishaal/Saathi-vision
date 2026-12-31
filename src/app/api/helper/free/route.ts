import { z } from "zod";
import { db } from "@/server/db";
import { getState } from "@/server/feed";
import { readBody, route } from "@/server/http";
import { requireHelper } from "@/server/session";

const Body = z.object({ minutes: z.int().min(0).max(240) });

/** "I am free now": matching only looks at helpers whose free_until is still ahead. 0 means not free. */
export function POST(req: Request) {
  return route(async () => {
    const p = await requireHelper();
    const { minutes } = await readBody(req, Body);
    const freeUntil = minutes ? new Date(Date.now() + minutes * 60_000).toISOString() : null;
    const saved = await db.from("people").update({ free_until: freeUntil }).eq("id", p.id);
    if (saved.error) throw saved.error;
    const step = p.verified && minutes ? "H_READY" : "H_WAITING";
    const moved = await db.from("conversations").update({ step, updated_at: new Date().toISOString() })
      .eq("person_id", p.id).in("step", ["H_WAITING", "H_READY"]); // a helper in a chat stays in it
    if (moved.error) throw moved.error;
    return getState({ ...p, free_until: freeUntil });
  });
}
