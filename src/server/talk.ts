import "server-only";
import type { AppState } from "@/contracts";
import { db } from "./db";
import { addMessage, getState, hasMessage } from "./feed";
import { HttpError } from "./http";
import type { Person } from "./session";
import { steps, type Data } from "./steps";

export interface Said { clientId: string; text?: string; choice?: string; original?: string; voicePath?: string }

export async function allow(personId: string, action: string, max: number, seconds: number): Promise<boolean> {
  const { data, error } = await db.rpc("allow_action", { p_person: personId, p_action: action, p_max: max, p_seconds: seconds });
  if (error) throw error;
  return data === true;
}

/** One turn from her: a typed or heard text, or a button tap. Safe to retry with the same clientId. */
export async function takeTurn(p: Person, said: Said): Promise<AppState> {
  const [seen, allowed, { data: convo, error }] = await Promise.all([hasMessage(p.id, said.clientId),
    allow(p.id, "message", 20, 60), db.from("conversations").select("step, data, version").eq("person_id", p.id).single()]);
  if (seen) return getState(p);
  if (!allowed) throw new HttpError(429, "slow_down");
  if (error) throw error;
  const data = convo.data as Data, version = convo.version as number;
  const step = steps[convo.step as string];
  if (!step || step.input === "none") throw new HttpError(409, "too_late");

  const choice = said.choice ? step.choices(p.lang, data).find((c) => c.id === said.choice) : undefined;
  if (said.choice && !choice) throw new HttpError(400, "bad_input");
  const text = said.text?.trim() || null;
  const out = await step.handle({ text, choice: choice?.id ?? null, lang: p.lang, spoken: !!said.voicePath }, data);

  // Save the step first: if another turn got in between, nothing is written and she can send again.
  const saved = await db.from("conversations")
    .update({ step: out.step, data: out.data, version: version + 1, updated_at: new Date().toISOString() })
    .eq("person_id", p.id).eq("version", version).select("person_id");
  if (saved.error) throw saved.error;
  if (!saved.data.length) throw new HttpError(409, "too_late");

  const [changed, checked] = await Promise.all([
    out.person ? db.from("people").update(out.person).eq("id", p.id) : { error: null },
    out.check ? db.from("checks").insert({ founder_id: p.id, ...out.check }) : { error: null },
    addMessage(p.id, { clientId: said.clientId, who: "me", body: choice?.label ?? text ?? "", original: said.original, voicePath: said.voicePath },
      ...out.say.map((s) => ({ who: "saathi" as const, kind: s.kind, textKey: s.key, vars: s.vars, data: s.data }))),
  ]);
  if (changed.error) throw changed.error;
  if (checked.error) throw checked.error;
  return getState(p);
}
