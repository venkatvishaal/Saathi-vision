import "server-only";
import type { AccountView, AppState, FeedMessage } from "@/contracts";
import { isTextKey, t, type TextKey } from "@/text";
import { db } from "./db";
import type { Person } from "./session";
import { steps, type Data } from "./steps";

export interface NewMessage {
  clientId?: string; who: FeedMessage["who"]; kind?: FeedMessage["kind"];
  textKey?: TextKey; vars?: Record<string, string | number>;
  body?: string; original?: string; voicePath?: string; data?: Data;
}

/** Adds messages once, in order, in one round trip. The (feed_id, client_id) key makes a retry a no-op. True when any was new. */
export async function addMessage(feedId: string, ...list: NewMessage[]): Promise<boolean> {
  const { data, error } = await db.from("messages").upsert(list.map((m) => ({
    feed_id: feedId, client_id: m.clientId ?? crypto.randomUUID(), who: m.who, kind: m.kind ?? "text",
    text_key: m.textKey ?? null, body: m.body ?? null, body_original: m.original ?? null,
    voice_path: m.voicePath ?? null, data: { ...m.data, ...(m.vars && { vars: m.vars }) },
  })), { onConflict: "feed_id,client_id", ignoreDuplicates: true }).select("id");
  if (error) throw error;
  return data.length > 0;
}

export async function hasMessage(feedId: string, clientId: string): Promise<boolean> {
  const { data, error } = await db.from("messages").select("id").eq("feed_id", feedId).eq("client_id", clientId).maybeSingle();
  if (error) throw error;
  return !!data;
}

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
  return {
    me: { id: p.id, role: p.role, lang: p.lang, verified: p.verified, freeUntil: p.free_until, helpedCount: p.helped_count },
    step, choices: view?.choices(p.lang, data) ?? [], input: view?.input ?? "none",
    messages: (rows.data as Row[]).map((r) => toFeed(r, p)),
    account: data.check ? { unitName: t(p.lang, `unit_${String(data.unit)}` as TextKey), ...(data.check as Omit<AccountView, "unitName">) } : null,
    request: null, chat: null, offers: [],
  };
}

function toFeed(r: Row, p: Person): FeedMessage {
  const { vars, ...data } = r.data as Data & { vars?: Record<string, string | number> };
  const spoken = r.who === "saathi" && !!r.text_key && r.kind !== "account"; // the account is drawn, not read out
  return {
    id: r.id, who: r.who, kind: r.kind, original: r.body_original, data, at: r.created_at,
    text: r.text_key && isTextKey(r.text_key) ? t(p.lang, r.text_key, vars) : (r.body ?? ""),
    hasVoice: !!r.voice_path || spoken,
  };
}
