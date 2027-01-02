"use client";
import { useState } from "react";
import type { AppState } from "@/contracts";
import { t, type TextKey } from "@/text";
import { Profile } from "./Profile";
import { ShareStory } from "./ShareStory";

const big = "min-h-14 w-full rounded border-2 border-ink px-4 text-left text-lg font-medium";
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

/** What a helper does outside a chat: say what they solved, say they are free, answer requests, share a story. */
export function HelperPanel({ state, take, refresh }: { state: AppState; take: (s: AppState) => void; refresh: () => Promise<void> }) {
  const lang = state.me.lang;
  const say = (k: TextKey, vars?: Record<string, string | number>) => t(lang, k, vars);
  const [note, setNote] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(!state.profile?.experience);
  const [sharing, setSharing] = useState(false);
  const [sharedId, setSharedId] = useState<number | null>(null);
  const offered = state.messages.findLast((m) => typeof m.data.draft === "string");
  const draft = offered && offered.id !== sharedId ? offered : undefined;
  const free = state.me.freeUntil && new Date(state.me.freeUntil) > new Date() ? new Date(state.me.freeUntil) : null;

  async function act(url: string, body: unknown, late?: TextKey) {
    setBusy(true); setNote(null);
    const res = await post(url, body);
    setBusy(false);
    if (res?.ok) return take(await res.json());
    if (res?.status === 409 && late) { setNote(late); return refresh(); }
    setNote(res ? (res.status === 429 ? "too_fast" : "error") : "offline");
  }

  return (
    <section aria-label={say("helper_title")} className="flex flex-col gap-3 border-t border-rule pt-4">
      {!state.me.verified && <p className="text-lg">{say("helper_unverified")}</p>}
      {state.profile && (editing
        ? <Profile state={state} profile={state.profile} onSaved={(s) => { setEditing(false); setNote("profile_saved"); take(s); }} />
        : <button type="button" className="py-2 text-left underline underline-offset-4" onClick={() => setEditing(true)}>{say("edit_experience")}</button>)}
      {free ? (
        <div className="flex items-center gap-3">
          <p className="flex-1 text-lg">{say("free_until", { time: free.toLocaleTimeString(lang === "ta" ? "ta-IN" : "en-IN", { hour: "numeric", minute: "2-digit" }) })}</p>
          <button type="button" disabled={busy} className="rounded border-2 border-ink px-4 py-2" onClick={() => void act("/api/helper/free", { minutes: 0 })}>{say("stop_free")}</button>
        </div>
      ) : (
        <>
          <p className="text-pencil">{say("not_free")}</p>
          <button type="button" disabled={busy} className={big} onClick={() => void act("/api/helper/free", { minutes: 60 })}>{say("free_now")}</button>
        </>
      )}

      {state.offers.map((o) => (
        <article key={o.requestId} className="flex flex-col gap-2 rounded border-2 border-cloth p-3">
          <p className="text-lg">{o.summary}</p>
          {o.why.length > 0 && <p className="text-pencil">{o.why.map((w) => say(`why_${w}` as TextKey)).join(" · ")}</p>}
          <div className="grid grid-cols-2 gap-3">
            <button type="button" disabled={busy} className={big} onClick={() => void act("/api/helper/answer", { requestId: o.requestId, accept: true }, "offer_taken")}>{say("accept")}</button>
            <button type="button" disabled={busy} className={big} onClick={() => void act("/api/helper/answer", { requestId: o.requestId, accept: false }, "offer_taken")}>{say("not_now")}</button>
          </div>
        </article>
      ))}

      {sharing || draft ? (
        <ShareStory key={draft?.id ?? 0} lang={lang} draft={draft && String(draft.data.draft)} field={draft && String(draft.data.field)} problem={draft && String(draft.data.problem)}
          onShared={() => { setSharing(false); setSharedId(offered?.id ?? null); setNote("shared"); }} />
      ) : (
        <button type="button" className="py-2 text-left underline underline-offset-4" onClick={() => setSharing(true)}>{say("share_story")}</button>
      )}
      <p role="status" className="min-h-7 text-pencil">{busy ? say("one_moment") : note ? say(note) : ""}</p>
    </section>
  );
}
