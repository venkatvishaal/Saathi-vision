"use client";
import { useState } from "react";
import { Field, Problem, Stage, type Lang } from "@/contracts";
import { t, type TextKey } from "@/text";

const box = "min-h-14 w-full rounded border-2 border-ink px-3 text-lg";

/** A story in the teller's own words. The team reads it before anyone hears it. */
export function ShareStory({ lang, draft = "", field = "food", problem = "pricing", onShared }:
  { lang: Lang; draft?: string; field?: string; problem?: string; onShared: () => void }) {
  const say = (k: TextKey) => t(lang, k);
  const [note, setNote] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function share(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setNote(null);
    const res = await fetch("/api/share", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind: "story",
      field: f.get("field"), problem: f.get("problem"), stage: f.get("stage"), text: f.get("text"), useName: f.get("useName") === "on" }) }).catch(() => null);
    setBusy(false);
    if (res?.ok) return onShared();
    setNote(res ? (res.status === 429 ? "too_fast" : "error") : "offline");
  }

  return (
    <form onSubmit={share} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{say("share_story")}</h2>
      <label className="flex flex-col gap-1">{say("story_text")}
        <textarea name="text" required minLength={20} maxLength={600} rows={5} defaultValue={draft} className={`${box} py-2`} />
      </label>
      <label className="flex flex-col gap-1">{say("your_field")}
        <select name="field" defaultValue={field} className={box}>
          {Field.options.map((f) => <option key={f} value={f}>{say(`field_${f}`)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">{say("story_problem")}
        <select name="problem" defaultValue={problem} className={box}>
          {Problem.options.map((p) => <option key={p} value={p}>{say(`problem_${p}`)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">{say("story_stage")}
        <select name="stage" defaultValue="running" className={box}>
          {Stage.options.map((s) => <option key={s} value={s}>{say(`stage_${s}`)}</option>)}
        </select>
      </label>
      <label className="flex items-center gap-3 text-lg"><input type="checkbox" name="useName" className="size-6 shrink-0" />{say("use_name")}</label>
      <button type="submit" disabled={busy} className="min-h-14 rounded bg-ink px-5 font-semibold text-paper disabled:opacity-50">{say("share")}</button>
      <p role="status" className="min-h-7 text-pencil">{busy ? say("one_moment") : note ? say(note) : ""}</p>
    </form>
  );
}
