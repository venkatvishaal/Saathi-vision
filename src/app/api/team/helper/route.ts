import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { db } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";

const Body = z.object({ id: z.uuid(), verified: z.boolean() });

/** The team marks a helper checked by phone. Only verified helpers are ever matched. */
export function POST(req: Request) {
  return route(async () => {
    requireTeam(req);
    const { id, verified } = await readBody(req, Body);
    const { data, error } = await db.from("people").update({ verified }).eq("id", id).eq("role", "helper").select("id");
    if (error) throw error;
    if (!data.length) throw new HttpError(400, "bad_input");
    if (!verified) await db.from("people").update({ free_until: null }).eq("id", id);
    return { ok: true };
  });
}

function requireTeam(req: Request) {
  const want = Buffer.from(process.env.TEAM_TOKEN ?? "");
  const got = Buffer.from(req.headers.get("x-team-token") ?? "");
  if (want.length < 16 || got.length !== want.length || !timingSafeEqual(got, want)) throw new HttpError(401, "no_session");
}
