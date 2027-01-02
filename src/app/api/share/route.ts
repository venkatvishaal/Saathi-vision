import { z } from "zod";
import { Field, Problem, Stage } from "@/contracts";
import { db } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { requirePerson } from "@/server/session";
import { saveStory } from "@/server/story";

const Body = z.object({ kind: z.enum(["story", "lesson"]), field: Field, problem: Problem, stage: Stage,
  text: z.string().trim().min(20).max(600), useName: z.boolean() });

/** A helper can share any time. A founder can share once day 5 says it worked; after a skipped day 5 it is kept as a demo story. */
export function POST(req: Request) {
  return route(async () => {
    const p = await requirePerson();
    const b = await readBody(req, Body);
    if (p.role === "helper") return { storyId: await saveStory(p, b) };
    const { data, error } = await db.from("followups").select("simulated").eq("founder_id", p.id).eq("outcome", "worked");
    if (error) throw error;
    if (!data.length) throw new HttpError(403, "not_yours");
    return { storyId: await saveStory(p, b, p.is_demo || data.every((f) => f.simulated)) };
  });
}
