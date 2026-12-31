import { z } from "zod";
import { Field, Problem, Stage } from "@/contracts";
import { db } from "@/server/db";
import { HttpError, readBody, route } from "@/server/http";
import { translate } from "@/server/providers/speech";
import { allow, requireHelper } from "@/server/session";
import { mask } from "@/server/understand";

const Body = z.object({ kind: z.enum(["story", "lesson"]), field: Field, problem: Problem, stage: Stage,
  text: z.string().trim().min(20).max(600), useName: z.boolean() });

/** Her story, in her words, waits unapproved until the team reads it. Her yes is recorded with it. */
export function POST(req: Request) {
  return route(async () => {
    const p = await requireHelper();
    const b = await readBody(req, Body);
    if (!(await allow(p.id, "story", 3, 3600))) throw new HttpError(429, "slow_down");
    const text = mask(b.text);
    const other = p.lang === "ta" ? "en" : "ta";
    const turned = (await translate(text, p.lang, other)) ?? text; // the team fixes it before approving
    const id = crypto.randomUUID();
    const mine = p.lang === "ta" ? { text_ta: text, text_en: turned.slice(0, 600) } : { text_en: text, text_ta: turned.slice(0, 900) };
    const saved = await db.from("stories").insert({ id, helper_id: p.id, kind: b.kind, field: b.field, problem: b.problem, stage: b.stage,
      ...mine, teller_name: b.useName ? p.display_name : null, approved: false, is_demo: p.is_demo });
    if (saved.error) throw saved.error;
    const yes = await db.from("consents").insert({ person_id: p.id, purpose: "share_story", ref_id: id, granted: true });
    if (yes.error) throw yes.error;
    return { storyId: id };
  });
}
