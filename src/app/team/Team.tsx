"use client";
// The team's own page. The server checks the code on every call, so this page holds no secret until someone types it.
import { useCallback, useEffect, useState, type ReactNode } from "react";
import type { Lang, TeamState } from "@/contracts";
import { t, type TextKey } from "@/text";
import { say, type TeamKey } from "./text";

const KEPT = "team-code"; // sessionStorage: gone when the tab closes, never in a link
const button = "min-h-11 rounded border-2 border-ink px-4 font-medium disabled:opacity-50";
const main = "min-h-11 rounded bg-ink px-4 font-semibold text-paper disabled:opacity-50";
const box = "w-full rounded border-2 border-ink px-3 py-2";
type Helper = TeamState["helpers"][number];
type Story = TeamState["stories"][number];

export function Team() {
  const [lang, setLang] = useState<Lang>("en");
  const [code, setCode] = useState("");
  const [state, setState] = useState<TeamState | null>(null);
  const [note, setNote] = useState<TeamKey | null>(null);
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const s = (key: TeamKey, vars?: Record<string, string | number>) => say(lang, key, vars);
  const word = (key: string) => t(lang, key as TextKey);

  const lock = useCallback((why: TeamKey | null) => { sessionStorage.removeItem(KEPT); setState(null); setCode(""); setNote(why); }, []);
  const call = useCallback((path: string, token: string, body?: object) => fetch(`/api/team/${path}`, { method: body ? "POST" : "GET", cache: "no-store",
    headers: { "x-team-token": encodeURI(token), ...(body && { "content-type": "application/json" }) }, body: body && JSON.stringify(body) }).catch(() => null), []);
  const load = useCallback(async (token: string) => {
    const res = await call("state", token);
    if (res?.ok) { sessionStorage.setItem(KEPT, token); setState(await res.json()); return true; }
    if (res?.status === 401) lock("bad_code"); else setNote(res ? "error" : "offline");
    return false;
  }, [call, lock]);
  useEffect(() => { const kept = sessionStorage.getItem(KEPT); if (kept) void load(kept); }, [load]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  async function open(e?: React.FormEvent) {
    e?.preventDefault();
    setBusy(true); setNote(null);
    await load(sessionStorage.getItem(KEPT) ?? code.trim());
    setBusy(false);
  }
  /** One change, then the lists are read again, so the page always shows what the database holds. */
  async function act(path: string, body: object, refused: Partial<Record<number, TeamKey>> = {}) {
    setBusy(true); setNote(null);
    const token = sessionStorage.getItem(KEPT) ?? "", res = await call(path, token, body);
    if (res?.status === 401) lock("bad_code");
    else if (await load(token)) setNote(res ? (res.ok ? "saved" : refused[res.status] ?? "error") : "offline");
    setBusy(false);
  }

  const other: Lang = lang === "ta" ? "en" : "ta";
  const status = <p role="status" className={`min-h-7 ${note && note !== "saved" ? "text-cloth" : "text-pencil"}`}>{busy ? s("loading") : note ? s(note) : ""}</p>;
  const top = (
    <header className="flex flex-wrap items-center gap-3">
      <h1 className="flex-1 text-[26px] font-semibold text-cloth">{s("title")}</h1>
      <button type="button" lang={other} className={button} onClick={() => setLang(other)}>{s("other_lang")}</button>
      {state && <button type="button" className={button} disabled={busy} onClick={() => void open()}>{s("refresh")}</button>}
      {state && <button type="button" className={button} onClick={() => lock(null)}>{s("close")}</button>}
    </header>
  );

  if (!state) return (
    <main className="mx-auto flex max-w-xl flex-col gap-4 p-4">
      {top}
      <form onSubmit={open} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1">{s("code")}
          <input type="password" required autoComplete="off" value={code} onChange={(e) => setCode(e.target.value)} className={`${box} min-h-14`} />
        </label>
        <button type="submit" disabled={busy} className={main}>{s("open")}</button>
      </form>
      {status}
    </main>
  );

  const names = new Map(state.helpers.map((h) => [h.id, h.name]));
  const helper = (h: Helper) => (
    <Card key={h.id} title={h.name ?? "?"} tag={h.isDemo ? s("demo") : undefined}>
      <p>{[h.profile.profession ?? word(`kind_${h.workKind}`), h.field && word(`field_${h.field}`), [h.district, h.country].filter(Boolean).join(", "), s("years", { n: h.years })].filter(Boolean).join(" · ")}</p>
      {h.profile.rolePlayed && <p>{s("role")}: {h.profile.rolePlayed}</p>}
      {h.profile.experience ? <p className="max-h-60 overflow-y-auto border-l-4 border-rule pl-3 whitespace-pre-line">{h.profile.experience}</p> : <p className="text-pencil">{s("no_experience")}</p>}
      {h.profile.sectors.length > 0 && <p>{s("sectors")}: {h.profile.sectors.map((f) => word(`field_${f}`)).join(", ")}</p>}
      {h.profile.solved.length > 0 && <p>{s("solved")}: {h.profile.solved.map((p) => word(`problem_${p}`)).join(", ")}</p>}
      {h.verified
        ? <button type="button" className={`${button} self-start`} disabled={busy} onClick={() => { if (confirm(s("unverify_sure", { name: h.name ?? "?" }))) void act("helper", { id: h.id, verified: false }); }}>{s("unverify")}</button>
        : <><p className="text-pencil">{s("call_first")}</p>
          <button type="button" className={`${main} self-start`} disabled={busy} onClick={() => void act("helper", { id: h.id, verified: true })}>{s("verify")}</button></>}
    </Card>
  );
  const story = (x: Story) => <StoryCard key={`${x.id}${x.approved}`} x={x} by={x.helperId ? names.get(x.helperId) ?? null : null} busy={busy} s={s} word={word}
    onSave={(approved, textEn, textTa) => void act("story", { id: x.id, approved, textEn, textTa }, { 400: "no_yes" })} />;
  const waiting = state.helpers.filter((h) => !h.verified), checked = state.helpers.filter((h) => h.verified);
  const drafts = state.stories.filter((x) => !x.approved), live = state.stories.filter((x) => x.approved);

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 p-4 pb-16">
      <div className="sticky top-0 border-b border-rule bg-paper pt-2">{top}{status}</div>
      <List title={s("helpers")} empty={s("no_helpers")}>{waiting.map(helper)}</List>
      <List title={s("checked")} empty={s("no_checked")}>{checked.map(helper)}</List>
      <List title={s("stories")} empty={s("no_stories")}>{drafts.map(story)}</List>
      <List title={s("live_stories")} empty={s("no_live")}>{live.map(story)}</List>
      <List title={s("founders")} empty={s("no_founders")}>
        {state.founders.slice(0, all ? undefined : 8).map((f) => (
          <Card key={f.id} title={[f.field ? word(`field_${f.field}`) : "?", f.district ?? s("no_place")].join(", ")} tag={f.simulated ? s("demo") : undefined}>
            <p>{s("step")}: {f.step}{f.cause && ` · ${s("cause")}: ${f.cause}`}{f.outcome && ` · ${s("outcome")}: ${f.outcome}`}</p>
            <div className="flex flex-wrap gap-3">
              {f.step === "TRYING" && <button type="button" className={main} disabled={busy} onClick={() => void act("day5", { founderId: f.id }, { 409: "nothing_due" })}>{s("jump")}</button>}
              <button type="button" className={button} disabled={busy} onClick={() => { if (confirm(s("reset_sure"))) void act("reset", { founderId: f.id }); }}>{s("reset")}</button>
            </div>
          </Card>
        ))}
      </List>
      {!all && state.founders.length > 8 && <button type="button" className={`${button} self-start`} onClick={() => setAll(true)}>{s("show_all", { n: state.founders.length })}</button>}
      <List title={s("usage")} empty="">{state.usage.map((u) => <p key={u.provider} className={u.units >= u.cap * 0.8 ? "text-cloth" : ""}>{u.provider}: {s("used", { units: Math.round(u.units * 10) / 10, cap: u.cap })}</p>)}</List>
    </main>
  );
}

function List({ title, empty, children }: { title: string; empty: string; children: ReactNode[] }) {
  return (
    <section aria-label={title} className="flex flex-col gap-3">
      <h2 className="text-xl font-semibold">{title} ({children.length})</h2>
      {children.length ? children : <p className="text-pencil">{empty}</p>}
    </section>
  );
}

function Card({ title, tag, children }: { title: string; tag?: string; children: ReactNode }) {
  return (
    <article aria-label={title} className="flex flex-col gap-2 rounded border border-rule p-3 wrap-anywhere">
      <h3 className="font-semibold">{title}{tag && <span className="ml-2 text-sm text-cloth">{tag}</span>}</h3>
      {children}
    </article>
  );
}

/** Both wordings can be corrected before anyone hears the story. */
function StoryCard({ x, by, busy, s, word, onSave }: { x: Story; by: string | null; busy: boolean; s: (k: TeamKey, v?: Record<string, string | number>) => string;
  word: (key: string) => string; onSave: (approved: boolean, textEn: string, textTa: string) => void }) {
  const [en, setEn] = useState(x.textEn);
  const [ta, setTa] = useState(x.textTa);
  const ready = en.trim() && ta.trim(), changed = en !== x.textEn || ta !== x.textTa;
  return (
    <Card title={`${word(`problem_${x.problem}`)}, ${word(`field_${x.field}`)}`} tag={x.isDemo ? s("demo") : undefined}>
      <p className="text-pencil">{[by ? s("story_by", { name: by }) : s("story_by_none"), x.tellerName && s("show_name", { name: x.tellerName }), x.approved && s("worked", { n: x.workedCount })].filter(Boolean).join(" · ")}</p>
      <label className="flex flex-col gap-1">{s("english")}<textarea lang="en" rows={4} maxLength={600} value={en} onChange={(e) => setEn(e.target.value)} className={box} /></label>
      <label className="flex flex-col gap-1">{s("tamil")}<textarea lang="ta" rows={4} maxLength={900} value={ta} onChange={(e) => setTa(e.target.value)} className={box} /></label>
      <div className="flex flex-wrap gap-3">
        {!x.approved && <button type="button" className={main} disabled={busy || !ready} onClick={() => onSave(true, en, ta)}>{s("approve")}</button>}
        {changed && <button type="button" className={button} disabled={busy || !ready} onClick={() => onSave(x.approved, en, ta)}>{s("save_text")}</button>}
        {x.approved && <button type="button" className={button} disabled={busy} onClick={() => onSave(false, x.textEn, x.textTa)}>{s("take_down")}</button>}
      </div>
    </Card>
  );
}
