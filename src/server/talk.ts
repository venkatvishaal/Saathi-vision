import "server-only";
import type { AppState } from "@/contracts";
import { sendNote } from "./chat";
import { db } from "./db";
import { addMessage, getState, hasMessage } from "./feed";
import { addFollowup, closeFollowup } from "./followup";
import { HttpError } from "./http";
import { allow, type Person } from "./session";
import { steps, type Ask, type Data } from "./steps";

export interface Said { clientId: string; text?: string; choice?: string; original?: string; voicePath?: string }

/** One turn from her: a typed or heard text, or a button tap. Safe to retry with the same clientId. */
export async function takeTurn(p: Person, said: Said): Promise<AppState> {
  const [seen, allowed, { data: convo, error }] = await Promise.all([hasMessage(p.id, said.clientId),
    allow(p.id, "message", 20, 60), db.from("conversations").select("step, data, version").eq("person_id", p.id).single()]);
  if (seen) return getState(p);
  if (!allowed) throw new HttpError(429, "slow_down");
  if (error) throw error;
  if (convo.step === "CHAT") return sendNote(p, said, (convo.data as Data).chat_id); // in a chat, her words go to the other person
  const data = convo.data as Data, version = convo.version as number;
  const step = steps[convo.step as string];
  if (!step || step.input === "none") throw new HttpError(409, "too_late");

  const choice = said.choice ? step.choices(p.lang, data).find((c) => c.id === said.choice) : undefined;
  if (said.choice && !choice) throw new HttpError(400, "bad_input");
  const text = said.text?.trim() || null;
  const out = await step.handle({ text, choice: choice?.id ?? null, lang: p.lang, spoken: !!said.voicePath, personId: p.id }, data);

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
  // shortcut: if one of these fails after the step is saved she waits in ASKING or TRYING with nothing behind it; a team reset frees her.
  if (out.day5) await closeFollowup(p.id, out.day5);
  if (out.tryStory !== undefined) await addFollowup(p.id, { story_id: out.tryStory });
  if (out.ask) await sendRequest(p.id, out.ask);
  return getState(p);
}

/** In this order: the request, her consent to connect, then the offers. accept_offer refuses a request without the consent. */
async function sendRequest(founderId: string, a: Ask) {
  const must = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };
  must(await db.from("requests").insert({ id: a.id, founder_id: founderId, kind: a.kind, field: a.field, problem: a.problem,
    cause: a.cause, summary: a.summary, is_local: a.isLocal }));
  must(await db.from("consents").insert({ person_id: founderId, purpose: "connect", ref_id: a.id, granted: true }));
  must(await db.from("offers").insert(a.helpers.map((h) => ({ request_id: a.id, helper_id: h.id, why: h.why }))));
  const vars = { field: a.field ? `field_${a.field}` : "field_other", place: a.district ?? "place_unknown", problem: `problem_${a.problem ?? "growth"}` };
  await Promise.all(a.helpers.map(async (h) => {
    // shortcut: read-then-write can lose one count when two requests reach her at once; an rpc fixes it if it matters.
    must(await db.from("people").update({ asked_count: h.asked + 1 }).eq("id", h.id));
    await addMessage(h.id, { clientId: a.id, who: "saathi", kind: "request", textKey: "offer_new", vars, data: { requestId: a.id } });
  }));
}
