import { z } from "zod";
import { Field, HelperKind, Lang } from "@/contracts";
import { db } from "@/server/db";
import { addMessage, getState } from "@/server/feed";
import { readBody, route } from "@/server/http";
import { requirePerson, requireUserId } from "@/server/session";
import { mask } from "@/server/understand";

const place = z.string().trim().max(60);
const Body = z.discriminatedUnion("role", [
  z.object({ role: z.literal("founder"), lang: Lang }),
  z.object({ role: z.literal("helper"), lang: Lang, displayName: z.string().trim().min(1).max(60),
    workKind: HelperKind, profession: z.string().trim().max(60).nullish(), rolePlayed: z.string().trim().max(80).nullish(), field: Field.nullable(), district: place.min(1), state: place.min(1),
    country: place.min(1).default("India"), years: z.int().min(0).max(80) }),
]);

export function POST(req: Request) {
  return route(async () => {
    const id = await requireUserId();
    const body = await readBody(req, Body);
    const must = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };
    // A helper starts unverified: the team calls her before anyone is sent to her.
    const person: Record<string, unknown> = body.role === "founder" ? { id, role: body.role, lang: body.lang }
      : { id, role: body.role, lang: body.lang, display_name: body.displayName, work_kind: body.workKind, field: body.field,
          district: body.district, state: body.state, country: body.country, years: body.years,
          profession: body.profession ? mask(body.profession) : null, role_played: body.rolePlayed ? mask(body.rolePlayed) : null, verified: false };
    must(await db.from("people").upsert(person, { onConflict: "id" }));
    must(await db.from("conversations").upsert({ person_id: id, step: body.role === "founder" ? "PROBLEM" : "H_WAITING", data: {}, version: 0 },
      { onConflict: "person_id", ignoreDuplicates: true }));
    const seen = must(await db.from("consents").select("id").eq("person_id", id).eq("purpose", "join").limit(1));
    if (!seen.data?.length) must(await db.from("consents").insert({ person_id: id, purpose: "join", granted: true }));
    if (body.role === "founder") await addMessage(id, { clientId: id, who: "saathi", textKey: "hello" }); // her ID as client_id: hello is sent once
    return getState(await requirePerson());
  });
}
