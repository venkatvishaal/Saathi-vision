import { z } from "zod";
import { db } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { requireTeam } from "@/server/session";

const Body = z.object({ founderId: z.uuid() });

/** Skips the 5 days for one founder. The follow-up is marked simulated, and her screen says so. */
export function POST(req: Request) {
  return route(async () => {
    requireTeam(req);
    const { founderId } = await readBody(req, Body);
    const due = await db.from("followups").update({ due_at: new Date().toISOString(), simulated: true })
      .eq("founder_id", founderId).eq("status", "waiting").select("id");
    if (due.error) throw due.error;
    if (!due.data.length) throw new HttpError(409, "too_late"); // she has not said she will try anything
    const { error } = await db.rpc("ask_due_followups");
    if (error) throw error;
    return { ok: true, simulated: true };
  });
}
