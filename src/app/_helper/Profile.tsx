"use client";
import { useState } from "react";
import { Field, HelperKind, Problem, type AppState, type HelperProfile } from "@/contracts";
import { t, type TextKey } from "@/text";

const box = "min-h-14 w-full rounded border-2 border-ink px-3 text-lg";
const main = "min-h-14 rounded bg-ink px-5 font-semibold text-paper disabled:opacity-50";

/** The helper tells what they solved, the AI proposes labels, and the helper corrects them before saving. */
export function Profile({ state, profile, onSaved }: { state: AppState; profile: HelperProfile; onSaved: (s: AppState) => void }) {
  const say = (k: TextKey) => t(state.me.lang, k);
  const [text, setText] = useState(profile.experience ?? "");
  const [picks, setPicks] = useState<Pick<HelperProfile, "workKind" | "sectors" | "solved"> | null>(null);
  const [share, setShare] = useState(false);
  const [note, setNote] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function post(body: object) {
    setBusy(true); setNote(null);
    const res = await fetch("/api/helper/profile", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
    setBusy(false);
    if (res?.ok) return res.json();
    setNote(res ? (res.status === 429 ? "too_fast" : "error") : "offline");
    return null;
  }
  async function read(e: React.FormEvent) {
    e.preventDefault();
    const found = await post({ do: "read", text });
    if (!found) return;
    // What the helper chose at sign-up stays, unless they said "something else" and the AI found a closer kind.
    setPicks({ workKind: profile.workKind === "other" && found.kind ? found.kind : profile.workKind,
      sectors: found.sectors.length ? found.sectors : profile.sectors.length ? profile.sectors : [], solved: found.solved.length ? found.solved : profile.solved });
    setNote(found.sectors.length || found.solved.length ? null : "tick_yourself");
  }
  async function save() {
    const next = await post({ do: "save", text, ...picks, share });
    if (next) onSaved(next);
  }
  const flip = <T,>(list: T[], x: T) => list.includes(x) ? list.filter((y) => y !== x) : list.length < 5 ? [...list, x] : list;
  const ticks = <T extends string>(title: TextKey, options: readonly T[], chosen: T[], label: (x: T) => TextKey, set: (next: T[]) => void) => (
    <fieldset className="flex flex-col gap-1">
      <legend className="mb-1 font-semibold">{say(title)}</legend>
      <div className="grid grid-cols-2 gap-x-3">
        {options.map((x) => (
          <label key={x} className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-6 shrink-0" checked={chosen.includes(x)} onChange={() => set(flip(chosen, x))} />{say(label(x))}</label>
        ))}
      </div>
    </fieldset>
  );

  return (
    <form onSubmit={read} className="flex flex-col gap-3 rounded border-2 border-ink p-3">
      <h2 className="text-xl font-semibold">{say("experience_title")}</h2>
      <label className="flex flex-col gap-1">{say("experience_ask")}
        <textarea required minLength={20} maxLength={5000} rows={8} value={text} onChange={(e) => { setText(e.target.value); setPicks(null); }} className={`${box} py-2`} />
      </label>
      {!picks ? <button type="submit" disabled={busy} className={main}>{say("next")}</button> : (
        <>
          <p>{say("check_labels")}</p>
          <label className="flex flex-col gap-1">{say("work_kind")}
            <select value={picks.workKind} onChange={(e) => setPicks({ ...picks, workKind: e.target.value as HelperKind })} className={box}>
              {HelperKind.options.map((k) => <option key={k} value={k}>{say(`kind_${k}`)}</option>)}
            </select>
          </label>
          {ticks("sectors_title", Field.options, picks.sectors, (f) => `field_${f}`, (sectors) => setPicks({ ...picks, sectors }))}
          {ticks("solved_title", Problem.options, picks.solved, (p) => `problem_${p}`, (solved) => setPicks({ ...picks, solved }))}
          <label className="flex items-center gap-3 text-lg"><input type="checkbox" className="size-6 shrink-0" checked={share} onChange={(e) => setShare(e.target.checked)} />{say("share_experience")}</label>
          {state.me.verified && <p className="text-cloth">{say("recheck")}</p>}
          <button type="button" disabled={busy || !picks.sectors.length || !picks.solved.length} onClick={() => void save()} className={main}>{say("save")}</button>
        </>
      )}
      <p role="status" className="min-h-7 text-pencil">{busy ? say("one_moment") : note ? say(note) : ""}</p>
    </form>
  );
}
