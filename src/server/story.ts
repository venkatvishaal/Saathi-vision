import "server-only";
import type { Field, Problem, Stage, Story } from "@/contracts";
import { db } from "./db";
import { HttpError } from "./http";
import { translate } from "./providers/speech";
import { allow, type Person } from "./session";
import { mask } from "./understand";

export interface Told { kind: Story["kind"]; field: Field; problem: Problem; stage: Stage; text: string; useName: boolean }

/** A story in the teller's own words waits unapproved until the team reads it. Their yes is recorded with it. The same words are kept once. */
export async function saveStory(p: Person, s: Told, isDemo = p.is_demo): Promise<string> {
  if (!(await allow(p.id, "story", 3, 3600))) throw new HttpError(429, "slow_down");
  const text = mask(s.text), column = p.lang === "ta" ? "text_ta" : "text_en";
  const before = await db.from("stories").select("id").eq("helper_id", p.id).eq(column, text).limit(1);
  if (before.error) throw before.error;
  if (before.data.length) return before.data[0]!.id as string;
  const turned = (await translate(text, p.lang, p.lang === "ta" ? "en" : "ta")) ?? text; // the team fixes it before approving
  const id = crypto.randomUUID();
  const mine = p.lang === "ta" ? { text_ta: text, text_en: turned.slice(0, 600) } : { text_en: text, text_ta: turned.slice(0, 900) };
  const saved = await db.from("stories").insert({ id, helper_id: p.id, kind: s.kind, field: s.field, problem: s.problem, stage: s.stage,
    ...mine, teller_name: s.useName ? p.display_name : null, approved: false, is_demo: isDemo });
  if (saved.error) throw saved.error;
  const yes = await db.from("consents").insert({ person_id: p.id, purpose: "share_story", ref_id: id, granted: true });
  if (yes.error) throw yes.error;
  return id;
}
