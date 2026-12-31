import { z } from "zod";
import { Lang } from "@/contracts";
import { db } from "@/server/db";
import { addMessage, getState } from "@/server/feed";
import { readBody, route } from "@/server/http";
import { requirePerson, requireUserId } from "@/server/session";

// shortcut: founders only; helper sign-up (displayName, workKind, field, place, years) comes in phase A3.
const Body = z.object({ role: z.literal("founder"), lang: Lang });

export function POST(req: Request) {
  return route(async () => {
    const id = await requireUserId();
    const { role, lang } = await readBody(req, Body);
    const must = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };
    must(await db.from("people").upsert({ id, role, lang }, { onConflict: "id" }));
    must(await db.from("conversations").upsert({ person_id: id, step: "PROBLEM", data: {}, version: 0 },
      { onConflict: "person_id", ignoreDuplicates: true }));
    const seen = must(await db.from("consents").select("id").eq("person_id", id).eq("purpose", "join").limit(1));
    if (!seen.data?.length) must(await db.from("consents").insert({ person_id: id, purpose: "join", granted: true }));
    await addMessage(id, { clientId: id, who: "saathi", textKey: "hello" }); // her ID as client_id: hello is sent once
    return getState(await requirePerson());
  });
}
