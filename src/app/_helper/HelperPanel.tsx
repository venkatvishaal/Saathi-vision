"use client";
import { useState } from "react";
import { Field, Problem, Stage, type AppState } from "@/contracts";
import { t, type TextKey } from "@/text";

const big = "min-h-14 w-full rounded border-2 border-ink px-4 text-left text-lg font-medium";
const box = "min-h-14 w-full rounded border-2 border-ink px-3 text-lg";
const post = (url: string, body: unknown) =>
  fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);

/** What a helper does outside a chat: say she is free, answer requests, share a story. */
export function HelperPanel({ state, take, refresh }: { state: AppState; take: (s: AppState) => void; refresh: () => Promise<void> }) {
  const lang = state.me.lang;
  const say = (k: TextKey, vars?: Record<string, string | number>) => t(lang, k, vars);
  const [note, setNote] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);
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

  async function share(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setNote(null);
    const res = await post("/api/share", { kind: "story", field: f.get("field"), problem: f.get("problem"), stage: f.get("stage"),
      text: f.get("text"), useName: f.get("useName") === "on" });
    setBusy(false);
    if (res?.ok) { setSharing(false); setSharedId(offered?.id ?? null); return setNote("shared"); }
    setNote(res ? (res.status === 429 ? "too_fast" : "error") : "offline");
  }

  return (
    <section aria-label={say("helper_title")} className="flex flex-col gap-3 border-t border-rule pt-4">
      {!state.me.verified && <p className="text-lg">{say("helper_unverified")}</p>}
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
        <form onSubmit={share} className="flex flex-col gap-3" key={draft?.id ?? 0}>
          <h2 className="text-xl font-semibold">{say("share_story")}</h2>
          <label className="flex flex-col gap-1">{say("story_text")}
            <textarea name="text" required minLength={20} maxLength={600} rows={5} defaultValue={String(draft?.data.draft ?? "")} className={`${box} py-2`} />
          </label>
          <label className="flex flex-col gap-1">{say("your_field")}
            <select name="field" defaultValue={String(draft?.data.field ?? "food")} className={box}>
              {Field.options.map((f) => <option key={f} value={f}>{say(`field_${f}`)}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">{say("story_problem")}
            <select name="problem" defaultValue={String(draft?.data.problem ?? "pricing")} className={box}>
              {Problem.options.map((p) => <option key={p} value={p}>{say(`problem_${p}`)}</option>)}
            </select>
          </label>
          <label className="flex flex-col gap-1">{say("story_stage")}
            <select name="stage" defaultValue="running" className={box}>
              {Stage.options.map((s) => <option key={s} value={s}>{say(`stage_${s}`)}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-3 text-lg"><input type="checkbox" name="useName" className="size-6" />{say("use_name")}</label>
          <button type="submit" disabled={busy} className="min-h-14 rounded bg-ink px-5 font-semibold text-paper">{say("share")}</button>
        </form>
      ) : (
        <button type="button" className="py-2 text-left underline underline-offset-4" onClick={() => setSharing(true)}>{say("share_story")}</button>
      )}
      <p role="status" className="min-h-7 text-pencil">{busy ? say("one_moment") : note ? say(note) : ""}</p>
    </section>
  );
}
