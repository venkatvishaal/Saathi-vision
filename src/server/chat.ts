import "server-only";
import type { AppState } from "@/contracts";
import type { TextKey } from "@/text";
import { db } from "./db";
import { addMessage, addToFeeds, chatView, getState, type ChatPerson } from "./feed";
import { HttpError } from "./http";
import { translate } from "./providers/speech";
import { addFollowup } from "./followup";
import type { Person } from "./session";
import { mask } from "./understand";

const must = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

/** Both feeds get the safety line first, then who is on the other side. accept_offer has already moved both to CHAT. */
export async function openChat(chatId: string) {
  const c = must(await db.from("chats").select("founder_id, helper_id").eq("id", chatId).single()).data!;
  const { data: rows } = must(await db.from("people").select("id, lang, field, district, country, work_kind, profession, is_demo").in("id", [c.founder_id, c.helper_id]));
  const people = rows as ChatPerson[];
  const founder = people.find((x) => x.id === c.founder_id)!, helper = people.find((x) => x.id === c.helper_id)!;
  const about = (x: ChatPerson, key: TextKey) => ({ who: "saathi" as const, kind: "notice" as const, chatId, clientId: crypto.randomUUID(),
    textKey: x.work_kind === "banker" ? "chat_with_banker" as const : ["finance", "marketing", "other"].includes(x.work_kind) ? "chat_with_expert" as const : key,
    vars: { field: x.field ? `field_${x.field}` : "field_other", work: x.profession ?? `kind_${x.work_kind}`, place: placeOf(x) } });
  const safety = () => ({ who: "saathi" as const, kind: "notice" as const, chatId, clientId: crypto.randomUUID(), textKey: "chat_safety" as const });
  const demo = helper.is_demo ? [{ who: "saathi" as const, kind: "notice" as const, chatId, textKey: "demo_person" as const }] : [];
  await Promise.all([
    addMessage(founder.id, safety(), about(helper, "chat_with_helper"), ...demo),
    addMessage(helper.id, safety(), about(founder, "chat_with_founder")),
  ]);
}

/** Her town, and the country too when it is not India. */
const placeOf = (x: ChatPerson) => !x.district ? "place_unknown" : !x.country || /^\s*(india|இந்தியா)\s*$/iu.test(x.country) ? x.district : `${x.district}, ${x.country}`;

export interface Note { clientId: string; text?: string | null; voicePath?: string }

/** The open chat she is in, or null. */
export async function myChat(p: Person) {
  const data = must(await db.from("conversations").select("step, data").eq("person_id", p.id).single()).data!;
  const chatId = (data.data as { chat_id?: unknown }).chat_id;
  return data.step === "CHAT" && typeof chatId === "string" ? chatView(p, chatId) : null;
}

/**
 * One note into both feeds in one statement, with the same client_id, so a retry never makes a copy or a half.
 * Same language: the words and recording pass on. Otherwise the text is translated.
 */
export async function sendNote(p: Person, note: Note, chatId: unknown): Promise<AppState> {
  const chat = typeof chatId === "string" ? await chatView(p, chatId) : null;
  if (!chat) throw new HttpError(409, "too_late");
  const words = note.text?.trim() ? mask(note.text.trim()).slice(0, 2000) : "";
  const same = chat.other.lang === p.lang;
  if (!same && !words) throw new HttpError(503, "voice_unavailable"); // a voice note in another language needs its words
  const turned = same ? words : await translate(words, p.lang, chat.other.lang);
  const theirs = same
    ? { body: words, voicePath: note.voicePath }
    : turned ? { body: turned.slice(0, 2000), original: words, data: { tts: true } } : { body: words, original: words, data: { untranslated: true } };
  await addToFeeds([{ feedId: chat.other.id, clientId: note.clientId, who: "other", chatId: chat.id, ...theirs },
    { feedId: p.id, clientId: note.clientId, who: "me", chatId: chat.id, body: words, voicePath: note.voicePath }]);
  return getState(p);
}

/**
 * Either person ends the chat. A report also takes the helper out of matching until the team checks her again.
 * Then the founder tries what she heard (day 5 asks), and the helper is thanked and offered her own words as a story.
 */
export async function endChat(p: Person, report: boolean): Promise<AppState> {
  const chat = await myChat(p);
  if (!chat) throw new HttpError(409, "too_late");
  const ended = must(await db.from("chats").update({ ended_at: new Date().toISOString(), reported: report })
    .eq("id", chat.id).is("ended_at", null).select("id"));
  if (!ended.data?.length) throw new HttpError(409, "too_late"); // the other person ended it first
  const founderId = chat.founderId, helperId = founderId === p.id ? chat.other.id : p.id;
  const [req, helper, mine] = await Promise.all([
    db.from("requests").update({ status: "closed" }).eq("id", chat.requestId).select("field, problem").single(),
    db.from("people").select("verified, free_until, helped_count, field").eq("id", helperId).single(),
    // Only her own notes: the founder's words never go into a story.
    db.from("messages").select("body").eq("feed_id", helperId).eq("chat_id", chat.id).eq("who", "me").order("id"),
  ]);
  must(req); must(helper); must(mine);
  const h = helper.data!;
  const free = !report && h.verified && !!h.free_until && new Date(h.free_until) > new Date();
  must(await db.from("people").update(report ? { verified: false, free_until: null } : { helped_count: h.helped_count + 1 }).eq("id", helperId));
  await Promise.all([
    moveOn(founderId, "TRYING", { chat_id: null, helper_id: helperId, tried_story: null }),
    moveOn(helperId, free ? "H_READY" : "H_WAITING", { chat_id: null }),
    addFollowup(founderId, { helper_id: helperId }),
  ]);

  const draft = (mine.data ?? []).map((m) => (m.body as string | null)?.trim()).filter(Boolean).join(" ").slice(0, 600);
  const closing = (id: string) => ({ who: "saathi" as const, kind: "notice" as const, chatId: chat.id,
    textKey: report && id === p.id ? "chat_reported" as const : "chat_ended" as const });
  await Promise.all([
    addMessage(founderId, closing(founderId), { who: "saathi", textKey: "trying" }),
    addMessage(helperId, closing(helperId), ...(report ? [] : [{ who: "saathi" as const, textKey: "helper_thanks" as const },
      ...(draft.length >= 20 ? [{ who: "saathi" as const, kind: "notice" as const, textKey: "story_offer" as const,
        data: { draft, field: h.field ?? req.data?.field ?? "other", problem: req.data?.problem ?? "growth" } }] : [])])),
  ]);
  return getState(p);
}

/** Ends her open chat and request from outside (a delete or a team reset), so the other person is not left waiting. */
export async function leaveChat(personId: string) {
  const { data: open } = must(await db.from("chats").update({ ended_at: new Date().toISOString() })
    .or(`founder_id.eq.${personId},helper_id.eq.${personId}`).is("ended_at", null).select("request_id, founder_id, helper_id"));
  for (const c of open ?? []) {
    must(await db.from("requests").update({ status: "closed" }).eq("id", c.request_id));
    const founderStays = c.helper_id === personId, other = founderStays ? c.founder_id : c.helper_id;
    await moveOn(other, founderStays ? "NOBODY_FREE" : "H_WAITING", { chat_id: null }); // a founder can then ask again or hear a story
    await addMessage(other, { who: "saathi", kind: "notice", textKey: "chat_ended" }); // no chatId: a delete would take this line too
  }
  const { data: asking } = must(await db.from("requests").update({ status: "closed" }).eq("founder_id", personId).eq("status", "asking").select("id"));
  if (asking?.length) must(await db.from("offers").update({ status: "late" }).in("request_id", asking.map((r) => r.id)).eq("status", "sent"));
}

/** A new step from outside her own turn. `more` is added to what is known; null forgets it all. version + 1, so a turn that read the old step cannot write over this one. */
export async function moveOn(personId: string, step: string, more: Record<string, unknown> | null) {
  const { data: c } = must(await db.from("conversations").select("data, version").eq("person_id", personId).single());
  must(await db.from("conversations").update({ step, data: more ? { ...(c!.data as object), ...more } : {}, version: (c!.version as number) + 1,
    updated_at: new Date().toISOString() }).eq("person_id", personId));
}
