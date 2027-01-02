"use client";
import { useState } from "react";
import { Field, HelperKind, type AppState, type Lang } from "@/contracts";
import { t, type TextKey } from "@/text";

const box = "min-h-14 w-full rounded border-2 border-ink px-3 text-lg";

/** One-minute helper sign-up: name, what they are, role, place, years. They start unverified. */
export function SignUp({ lang, onJoined }: { lang: Lang; onJoined: (s: AppState) => void }) {
  const say = (k: TextKey) => t(lang, k);
  const [kind, setKind] = useState<HelperKind>("founder");
  const [note, setNote] = useState<TextKey | null>(null);
  const [busy, setBusy] = useState(false);

  async function join(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setNote(null);
    const res = await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({
      role: "helper", lang, workKind: kind, displayName: f.get("name"), field: f.get("field") || null,
      profession: f.get("profession") || null, rolePlayed: f.get("role") || null, country: f.get("country"),
      district: f.get("district"), state: f.get("state"), years: Number(f.get("years") || 0) }) }).catch(() => null);
    setBusy(false);
    if (!res?.ok) return setNote(res ? "error" : "offline");
    onJoined(await res.json());
  }

  return (
    <form onSubmit={join} className="flex flex-col gap-4">
      <h1 className="text-[26px] font-semibold text-cloth">{say("helper_title")}</h1>
      <label className="flex flex-col gap-1">{say("your_name")}<input name="name" required maxLength={60} autoComplete="given-name" className={box} /></label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1">{say("work_kind")}</legend>
        {HelperKind.options.map((id) => (
          <button key={id} type="button" aria-pressed={kind === id} onClick={() => setKind(id)}
            className={`${box} text-left ${kind === id ? "bg-ink text-paper" : ""}`}>{say(`kind_${id}`)}</button>
        ))}
      </fieldset>
      {kind === "other" && <label className="flex flex-col gap-1">{say("your_profession")}<input name="profession" required maxLength={60} className={box} /></label>}
      <label className="flex flex-col gap-1">{say("your_role")}<input name="role" maxLength={80} className={box} /></label>
      <label className="flex flex-col gap-1">{say("your_field")}
        <select name="field" required={kind === "founder" || kind === "cofounder"} defaultValue="" className={box}>
          <option value="" />
          {Field.options.map((f) => <option key={f} value={f}>{say(`field_${f}`)}</option>)}
        </select>
      </label>
      <label className="flex flex-col gap-1">{say("your_district")}<input name="district" required maxLength={60} className={box} /></label>
      <label className="flex flex-col gap-1">{say("your_state")}<input name="state" required maxLength={60} defaultValue={say("default_state")} className={box} /></label>
      <label className="flex flex-col gap-1">{say("your_country")}<input name="country" required maxLength={60} defaultValue={say("default_country")} autoComplete="country-name" className={box} /></label>
      <label className="flex flex-col gap-1">{say("your_years")}<input name="years" type="number" inputMode="numeric" min={0} max={80} defaultValue={0} className={box} /></label>
      <button type="submit" disabled={busy} className="min-h-14 rounded bg-ink px-5 text-xl font-semibold text-paper disabled:opacity-50">{say("join")}</button>
      <p role="status" className="min-h-7 text-pencil">{busy ? say("one_moment") : note ? say(note) : ""}</p>
    </form>
  );
}
