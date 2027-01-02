import { z } from "zod";
import { leaveChat, moveOn } from "@/server/chat";
import { db } from "@/server/db";
import { addMessage } from "@/server/feed";
import { HttpError, readBody, route } from "@/server/http";
import { requireTeam } from "@/server/session";

const Body = z.object({ founderId: z.uuid() });

/** Starts a founder again from the first question and frees her if she is stuck. Her old messages stay. */
export function POST(req: Request) {
  return route(async () => {
    requireTeam(req);
    const { founderId } = await readBody(req, Body);
    const founder = await db.from("people").select("id").eq("id", founderId).eq("role", "founder").maybeSingle();
    if (founder.error) throw founder.error;
    if (!founder.data) throw new HttpError(400, "bad_input");
    await leaveChat(founderId);
    const gone = await db.from("followups").delete().eq("founder_id", founderId).eq("status", "waiting");
    if (gone.error) throw gone.error;
    await moveOn(founderId, "PROBLEM", null);
    await addMessage(founderId, { who: "saathi", textKey: "hello" });
    return { ok: true };
  });
}
