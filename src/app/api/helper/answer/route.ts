import { z } from "zod";
import { openChat } from "@/server/chat";
import { db } from "@/server/db";
import { addMessage, getState } from "@/server/feed";
import { HttpError, readBody, route } from "@/server/http";
import { requireHelper } from "@/server/session";

const Body = z.object({ requestId: z.uuid(), accept: z.boolean() });

/** Accept or not now. accept_offer lets exactly one helper in; the others are thanked. */
export function POST(req: Request) {
  return route(async () => {
    const p = await requireHelper();
    const { requestId, accept } = await readBody(req, Body);
    if (!accept) {
      const { error } = await db.from("offers").update({ status: "declined" }).eq("request_id", requestId).eq("helper_id", p.id).eq("status", "sent");
      if (error) throw error;
      return getState(p);
    }
    const { data: chatId, error } = await db.rpc("accept_offer", { p_request: requestId, p_helper: p.id });
    if (error) throw error;
    if (!chatId) throw new HttpError(409, "too_late"); // the screen tells her kindly that someone else said yes first
    await openChat(chatId as string);
    const { data: late } = await db.from("offers").select("helper_id").eq("request_id", requestId).eq("status", "late");
    await Promise.all((late ?? []).map((o) => addMessage(o.helper_id as string,
      { who: "saathi", kind: "notice", textKey: "offer_taken", data: { requestId } }))); // runs once: only the winner gets here
    return getState(p);
  });
}
