// Shared steps for the person-to-person tests. Import "./setup" first.
import { expect } from "vitest";
import { fake, post, signIn } from "./setup";
import { POST as join } from "@/app/api/join/route";
import { POST as say } from "@/app/api/say/route";
import { POST as choose } from "@/app/api/choose/route";

type Row = Record<string, unknown>;
let n = 0;
export const id = () => `00000000-0000-4000-8000-${String(++n).padStart(12, "0")}`;
export const typed = async (text: string, clientId = id()) => (await say(post({ clientId, text }))).json();
export const tap = async (choice: string) => (await choose(post({ clientId: id(), choice }))).json();

/** A verified helper who is free for the next hour. */
export function addHelper(hid: string, more: Row = {}) {
  (fake.db.tables.people ??= []).push({ id: hid, role: "helper", lang: "en", work_kind: "founder", field: "food", district: "Salem",
    verified: true, free_until: new Date(Date.now() + 3_600_000).toISOString(), years: 3, asked_count: 0, helped_count: 0, is_demo: false, ...more });
  (fake.db.tables.conversations ??= []).push({ person_id: hid, step: "H_READY", data: {}, version: 0 });
}

/** Pickles, Madurai, numbers skipped, no story, then "talk to someone": she is asked whether to connect. */
export async function toPersonYes(founder: string, lang: "en" | "ta" = "en") {
  signIn(founder);
  await join(post({ role: "founder", lang }));
  await typed(lang === "en" ? "I make pickles and they do not sell" : "என் ஊறுகாய் விற்கவில்லை");
  await typed(lang === "en" ? "yes" : "ஆம்");
  await typed("Madurai");
  await tap("skip");
  expect((await tap("person")).step).toBe("PERSON_YES");
}

/** Same rules as public.accept_offer in the core migration: first helper wins, consent required, the rest are late. */
export function fakeAcceptOffer() {
  fake.db.rpc.accept_offer = ({ p_request, p_helper }) => {
    const t = fake.db.tables;
    const offer = t.offers?.find((o) => o.request_id === p_request && o.helper_id === p_helper && o.status === "sent");
    if (!offer) return null;
    const req = t.requests!.find((r) => r.id === p_request && r.status === "asking" && (r.expires_at as string) > new Date().toISOString()
      && t.consents?.some((c) => c.person_id === r.founder_id && c.purpose === "connect" && c.ref_id === r.id && c.granted));
    if (!req) { offer.status = "late"; return null; }
    req.status = "connected";
    const chat = { id: crypto.randomUUID(), request_id: p_request, founder_id: req.founder_id, helper_id: p_helper, ended_at: null, reported: false };
    (t.chats ??= []).push(chat);
    for (const o of t.offers!) if (o.request_id === p_request && o.status === "sent") o.status = o.helper_id === p_helper ? "accepted" : "late";
    for (const c of t.conversations!) if (c.person_id === req.founder_id || c.person_id === p_helper)
      Object.assign(c, { step: "CHAT", data: { ...(c.data as Row), chat_id: chat.id }, version: (c.version as number) + 1 });
    return chat.id;
  };
}

/** Five days later. Same rules as public.ask_due_followups in the core migration, for every waiting follow-up. */
export function askDueFollowups(simulated = false) {
  const t = fake.db.tables;
  for (const f of t.followups!.filter((x) => x.status === "waiting")) {
    Object.assign(f, { status: "asked", simulated });
    const c = t.conversations!.find((x) => x.person_id === f.founder_id)!;
    Object.assign(c, { step: "DAY5", data: { ...(c.data as Row), followup_id: f.id }, version: (c.version as number) + 1 });
    fake.db.client.from("messages").insert({ feed_id: f.founder_id, client_id: crypto.randomUUID(), who: "saathi", kind: "notice",
      text_key: "day5_ask", data: { simulated } }).then(() => {});
  }
}
