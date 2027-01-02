import { z } from "zod";
import { db } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { requireTeam } from "@/server/session";

const Body = z.object({ id: z.uuid(), approved: z.boolean(), textEn: z.string().trim().min(1).max(600), textTa: z.string().trim().min(1).max(900) });

/** The team fixes the wording and approves. Only a demo story, or one with its teller's recorded yes, can be approved. */
export function POST(req: Request) {
  return route(async () => {
    requireTeam(req);
    const b = await readBody(req, Body);
    const [story, yes] = await Promise.all([db.from("stories").select("is_demo").eq("id", b.id).maybeSingle(),
      db.from("consents").select("id").eq("purpose", "share_story").eq("ref_id", b.id).eq("granted", true).limit(1)]);
    if (story.error) throw story.error;
    if (yes.error) throw yes.error;
    if (!story.data || (b.approved && !story.data.is_demo && !yes.data.length)) throw new HttpError(400, "bad_input");
    const { error } = await db.from("stories").update({ approved: b.approved, text_en: b.textEn, text_ta: b.textTa }).eq("id", b.id);
    if (error) throw error;
    return { ok: true };
  });
}
