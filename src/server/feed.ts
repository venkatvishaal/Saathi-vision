import "server-only";
import type { AccountView, AppState, FeedMessage, Field, HelperProfile, Lang } from "@/contracts";
import { isTextKey, t, type TextKey } from "@/text";
import { db } from "./db";
import type { Person } from "./session";
import { steps, type Data } from "./steps";

export interface NewMessage {
  clientId?: string; who: FeedMessage["who"]; kind?: FeedMessage["kind"];
  textKey?: TextKey; vars?: Record<string, string | number>;
  body?: string; original?: string; voicePath?: string; data?: Data; chatId?: string;
}

/** Adds messages once, in order, in one round trip. The (feed_id, client_id) key makes a retry a no-op. True when any was new. */
export const addMessage = (feedId: string, ...list: NewMessage[]) => addToFeeds(list.map((m) => ({ ...m, feedId })));

/** Messages for several feeds in one statement: all are written or none. */
export async function addToFeeds(list: (NewMessage & { feedId: string })[]): Promise<boolean> {
  const { data, error } = await db.from("messages").upsert(list.map((m) => ({
    feed_id: m.feedId, client_id: m.clientId ?? crypto.randomUUID(), who: m.who, kind: m.kind ?? "text",
    text_key: m.textKey ?? null, body: m.body ?? null, body_original: m.original ?? null,
    voice_path: m.voicePath ?? null, chat_id: m.chatId ?? null, data: { ...m.data, ...(m.vars && { vars: m.vars }) },
  })), { onConflict: "feed_id,client_id", ignoreDuplicates: true }).select("id");
  if (error) throw error;
  return data.length > 0;
}

export async function hasMessage(feedId: string, clientId: string): Promise<boolean> {
  const { data, error } = await db.from("messages").select("id").eq("feed_id", feedId).eq("client_id", clientId).maybeSingle();
  if (error) throw error;
  return !!data;
}

/** What she told us about her own work. */
export const profileOf = (p: Pick<Person, "work_kind" | "profession" | "role_played" | "experience" | "sectors" | "solved">): HelperProfile =>
  ({ workKind: p.work_kind, profession: p.profession, rolePlayed: p.role_played, experience: p.experience, sectors: p.sectors, solved: p.solved });

interface Row { id: number; who: FeedMessage["who"]; kind: FeedMessage["kind"]; text_key: string | null; body: string | null;
  body_original: string | null; voice_path: string | null; data: Data; created_at: string }

export async function getState(p: Person, after = 0): Promise<AppState> {
  const [convo, rows] = await Promise.all([
    db.from("conversations").select("step, data").eq("person_id", p.id).maybeSingle(),
    db.from("messages").select("id, who, kind, text_key, body, body_original, voice_path, data, created_at")
      .eq("feed_id", p.id).gt("id", after).order("id").limit(200),
  ]);
  if (convo.error) throw convo.error;
  if (rows.error) throw rows.error;
  const step = (convo.data?.step as string | undefined) ?? "PROBLEM";
  const data = (convo.data?.data as Data | undefined) ?? {};
  const view = steps[step];
  const [request, chat, offers] = await Promise.all([
    p.role === "founder" && typeof data.request_id === "string" ? requestView(data.request_id) : null,
    step === "CHAT" && typeof data.chat_id === "string" ? chatView(p, data.chat_id) : null,
    p.role === "helper" && step !== "CHAT" ? offersFor(p) : [],
  ]);
  return {
    me: { id: p.id, role: p.role, lang: p.lang, verified: p.verified, freeUntil: p.free_until, helpedCount: p.helped_count },
    profile: p.role === "helper" ? profileOf(p) : null,
    step, choices: view?.choices(p.lang, data) ?? [], input: view?.input ?? "none",
    messages: (rows.data as Row[]).map((r) => toFeed(r, p)),
    account: data.check ? { unitName: t(p.lang, `unit_${String(data.unit)}` as TextKey), ...(data.check as Omit<AccountView, "unitName">) } : null,
    request, chat: chat && { id: chat.id, otherField: chat.other.field, otherDistrict: chat.other.district, sameLanguage: chat.other.lang === p.lang },
    offers,
  };
}

const must = <T extends { error: unknown }>(r: T) => { if (r.error) throw r.error; return r; };

async function requestView(id: string): Promise<AppState["request"]> {
  const [req, sent] = await Promise.all([db.from("requests").select("id, status, expires_at").eq("id", id).maybeSingle(),
    db.from("offers").select("helper_id").eq("request_id", id)]);
  must(req); must(sent);
  return req.data ? { id: req.data.id, status: req.data.status, asked: sent.data?.length ?? 0, expiresAt: req.data.expires_at } : null;
}

export interface ChatPerson { id: string; lang: Lang; field: Field | null; district: string | null; country: string; work_kind: string; profession: string | null; is_demo: boolean }
/** The open chat she is in and the person on the other side. Null when it has ended. */
export async function chatView(p: Person, chatId: string): Promise<{ id: string; requestId: string; founderId: string; other: ChatPerson } | null> {
  const { data: c } = must(await db.from("chats").select("id, request_id, founder_id, helper_id, ended_at").eq("id", chatId).maybeSingle());
  if (!c || c.ended_at || (c.founder_id !== p.id && c.helper_id !== p.id)) return null;
  const otherId = c.founder_id === p.id ? c.helper_id : c.founder_id;
  const { data: other } = must(await db.from("people").select("id, lang, field, district, country, work_kind, profession, is_demo").eq("id", otherId).single());
  return { id: c.id, requestId: c.request_id, founderId: c.founder_id, other: other as ChatPerson };
}

/** A helper's open offers: still asking and not expired. She sees work, place and problem, never a name. */
async function offersFor(p: Person): Promise<AppState["offers"]> {
  const { data: mine } = must(await db.from("offers").select("request_id, why").eq("helper_id", p.id).eq("status", "sent"));
  if (!mine?.length) return [];
  const { data: reqs } = must(await db.from("requests").select("id, founder_id, field, problem, summary, expires_at")
    .in("id", mine.map((o) => o.request_id)).eq("status", "asking").gt("expires_at", new Date().toISOString()));
  if (!reqs?.length) return [];
  const { data: founders } = must(await db.from("people").select("id, district").in("id", reqs.map((r) => r.founder_id)));
  const place = new Map((founders ?? []).map((f) => [f.id as string, f.district as string | null]));
  return reqs.map((r) => {
    const district = place.get(r.founder_id) ?? null;
    const line = t(p.lang, "offer_new", { field: r.field ? `field_${r.field}` : "field_other", place: district ?? "place_unknown", problem: `problem_${r.problem ?? "growth"}` });
    // shortcut: her summary is in English, so only English-speaking helpers see it; translate it when Tamil helpers ask.
    return { requestId: r.id, field: r.field, district, summary: p.lang === "en" && r.summary ? `${line} “${r.summary}”` : line,
      why: mine.find((o) => o.request_id === r.id)?.why ?? [], expiresAt: r.expires_at };
  });
}

function toFeed(r: Row, p: Person): FeedMessage {
  const { vars, ...data } = r.data as Data & { vars?: Record<string, string | number> };
  const spoken = r.who === "saathi" && !!r.text_key && r.kind !== "account"; // the account is drawn, not read out
  return {
    id: r.id, who: r.who, kind: r.kind, original: r.body_original, data, at: r.created_at,
    text: r.text_key && isTextKey(r.text_key) ? t(p.lang, r.text_key, vars) : (r.body ?? ""),
    hasVoice: !!r.voice_path || spoken || (r.who === "other" && data.tts === true), // a translated note is voiced when played
  };
}
