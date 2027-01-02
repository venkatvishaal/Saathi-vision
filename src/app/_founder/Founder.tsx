"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import type { AppState, FeedMessage } from "@/contracts";
import { t, type TextKey } from "@/text";
import { browserClient } from "@/lib/supabase";
import { SAVED, useFeed, type Pending } from "./useFeed";
import { useRecorder } from "./useRecorder";
import { AccountBook } from "@/ui/AccountBook";
import { HelperPanel } from "../_helper/HelperPanel";
import { ShareStory } from "../_helper/ShareStory";
import { play, playAll, stopPlaying, unlock } from "./voice";

const big = "min-h-14 w-full rounded border-2 border-ink px-4 py-2 text-left text-lg leading-snug font-medium active:bg-rule disabled:opacity-50";

export function Founder({ first, fresh, opening }: { first: AppState; fresh: boolean; opening?: string }) {
  const lang = first.me.lang;
  const say = (k: TextKey, vars?: Record<string, string | number>) => t(lang, k, vars);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [sound, setSound] = useState(true);
  const [shared, setShared] = useState(false);
  const [aside, setAside] = useState<TextKey | null>(null);
  const typeBox = useRef<HTMLInputElement>(null);
  // flushSync: the box must be on the page before it can take the focus, which opens the keyboard.
  const openKeyboard = useCallback(() => { flushSync(() => setTyping(true)); typeBox.current?.focus(); }, []);
  const { state, pending, notice, setNotice, send, take, refresh } = useFeed(first, openKeyboard);
  const rec = useRecorder((clip) => void send({ clientId: crypto.randomUUID(), label: "", clip, failed: false }));

  // What she tapped on the opening is her first message, sent once like any other.
  const opened = useRef(false);
  useEffect(() => {
    if (!opening || opened.current) return;
    opened.current = true;
    void send({ clientId: crypto.randomUUID(), label: opening, text: opening, failed: false });
  }, [opening, send]);

  // Speak each new line from Saathi once, in order. On reopening the page, old lines stay quiet, and so does the hello she has already answered.
  const spoken = useRef(fresh && !opening ? 0 : (first.messages.at(-1)?.id ?? 0));
  useEffect(() => {
    const lines = state.messages.filter((m) => m.who !== "me" && m.hasVoice && m.id > spoken.current);
    if (!lines.length) return;
    spoken.current = lines.at(-1)!.id;
    if (sound) playAll(lines, lang);
  }, [state.messages, sound, lang]);

  const chat = state.step === "CHAT";
  // In a chat every note stays in order; outside it, Saathi's latest line is shown large.
  const current = chat ? undefined : state.messages.findLast((m) => m.who === "saathi");
  const otherLabel = say(state.me.role === "founder" ? "other_helper" : "other_founder");
  const thisChat = state.messages.slice(state.messages.findLastIndex((m) => m.text === say("chat_safety")) + 1);
  const demo = chat && thisChat.some((m) => m.text === say("demo_person"));
  const earlier = state.messages.filter((m) => m !== current);
  // On a phone: beside the question, but above a live chat, where the newest words must sit next to Speak.
  const account = state.account && <div className="min-[900px]:hidden"><AccountBook account={state.account} lang={lang} /></div>;
  const talk = state.input !== "none";
  const busy = pending.some((p) => !p.failed);

  // Bring the current step to just above the dock, or to the top when it is taller than the space there.
  const step = useRef<HTMLDivElement>(null);
  const dock = useRef<HTMLDivElement>(null);
  const moved = useRef(false);
  const follow = state.me.role === "founder" || chat; // a helper may be writing her experience
  const lastLine = state.messages.at(-1)?.id;
  useEffect(() => {
    if (!follow || !step.current || !dock.current) return;
    const box = step.current.getBoundingClientRect();
    const room = window.innerHeight - dock.current.offsetHeight - 32;
    const calm = !moved.current || matchMedia("(prefers-reduced-motion: reduce)").matches;
    moved.current = true;
    window.scrollBy({ top: box.height > room ? box.top - 16 : box.bottom - room - 16, behavior: calm ? "instant" : "smooth" });
  }, [follow, lastLine, pending.length, typing, state.step]);

  async function endChat(report: boolean) {
    const res = await fetch("/api/chat/end", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ report }) }).catch(() => null);
    if (res?.ok) return take(await res.json());
    if (res?.status === 409) return refresh();
    setNotice(res ? "error" : "offline");
  }

  async function deleteAll() {
    if (!confirm(say("delete_sure"))) return;
    stopPlaying();
    const res = await fetch("/api/delete-me", { method: "POST" }).catch(() => null);
    if (!res?.ok) return setNotice(res ? "error" : "offline");
    localStorage.removeItem(SAVED);
    await browserClient().auth.signOut({ scope: "local" }); // the account is gone, so only this phone needs to forget it
    location.reload();
  }

  const typed = (e: React.FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text) return;
    setDraft("");
    void send({ clientId: crypto.randomUUID(), label: text, text, failed: false });
  };

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="flex h-12 items-center justify-between bg-cloth px-4 text-paper">
        <span className="text-xl font-semibold">{say("saathi")}</span>
        <button type="button" aria-pressed={sound} className="px-2 py-1 underline-offset-4 hover:underline"
          onClick={() => { if (sound) stopPlaying(); setSound(!sound); }}>
          {say(sound ? "sound_on" : "sound_off")}
        </button>
      </header>

      <main className={`mx-auto flex w-full flex-1 flex-col px-4 ${state.account ? "max-w-xl min-[900px]:grid min-[900px]:max-w-6xl min-[900px]:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] min-[900px]:gap-16" : "max-w-2xl"}`}>
        <section aria-label={say("saathi")} className="flex flex-1 flex-col gap-4 pt-4">
          {chat && (
            <div className="sticky top-0 z-10 -mx-4 border-b-2 border-ink bg-paper px-4 py-2">
              <p className="text-lg font-semibold">{say("live_now", { who: otherLabel })}</p>
              {demo && <p className="text-cloth">{say("demo_person")}</p>}
            </div>
          )}
          {chat && account}
          <ol className="flex flex-col gap-2 text-pencil">
            {earlier.map((m) => <Line key={m.id} m={m} lang={lang} who={m.who === "me" ? say("you") : m.who === "other" ? otherLabel : say("saathi")}
              playLabel={say("play")} voiceLabel={say("voice_note")} untranslated={say("not_translated")} simulated={say("simulated")} />)}
            {pending.map((p) => <PendingLine key={p.clientId} p={p} say={say} onRetry={() => void send(p)} />)}
          </ol>

          {!chat && account}

          <div ref={step} className="flex flex-col gap-4">
            {current && (
              <div aria-live="polite" className="flex flex-col items-start gap-3 pt-2 sm:flex-row">
                <p className="w-full min-w-0 text-[26px] leading-snug font-medium wrap-break-word sm:flex-1">
                  {current.data.simulated === true && <span className="block text-base text-cloth">{say("simulated")}</span>}
                  {current.text}
                </p>
                {current.hasVoice && (
                  <button type="button" className="min-h-12 shrink-0 rounded border-2 border-ink px-3 active:bg-rule"
                    onClick={() => play(current.id, current.text, lang)}>{say("play")}</button>
                )}
              </div>
            )}
            {typeof current?.data.link === "string" && (
              <a href={current.data.link} className={`${big} flex items-center`}>{say("loan_page")}</a>
            )}

            {state.choices.length > 0 && (
              <div className={`grid gap-3 ${state.choices.length > 2 ? "grid-cols-2" : "grid-cols-1"}`}>
                {state.choices.map((c) => (
                  <button key={c.id} type="button" className={big} disabled={busy}
                    onClick={() => void send({ clientId: crypto.randomUUID(), label: c.label, choice: c.id, failed: false })}>
                    {c.label}
                  </button>
                ))}
              </div>
            )}

            {state.me.role === "helper" && !chat && <HelperPanel state={state} take={take} refresh={refresh} />}

            {state.me.role === "founder" && state.step === "DONE" && (shared ? <p className="text-lg">{say("shared")}</p>
              : <ShareStory lang={lang} onShared={() => setShared(true)} />)}

            {chat && (
              <div className="grid grid-cols-2 gap-3">
                <button type="button" className={big} disabled={busy} onClick={() => void endChat(false)}>{say("end_chat")}</button>
                <button type="button" className={`${big} border-cloth text-cloth`} disabled={busy} onClick={() => void endChat(true)}>{say("report")}</button>
              </div>
            )}
          </div>

          <button type="button" className="mt-6 mb-10 self-start py-2 text-pencil underline underline-offset-4" onClick={() => void deleteAll()}>{say("delete_all")}</button>

          <div ref={dock} className={`sticky bottom-0 -mx-4 mt-auto bg-paper px-4 ${talk ? "border-t-2 border-rule pt-1 pb-2" : ""}`}>
            <p role="status" className="min-h-2 text-pencil">
              {busy ? say("one_moment") : notice ? say(notice)
                : rec.mic === "refused" ? say("mic_refused") : rec.mic === "missing" ? say("mic_missing") : aside ? say(aside) : ""}
            </p>
            {talk && (
              <>
                {rec.mic === "listening" ? (
                  <button type="button" onClick={rec.stop}
                    className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-full border-4 border-cloth bg-paper px-5 text-cloth">
                    <span aria-hidden="true" className="size-5 shrink-0 bg-cloth" />
                    <span className="text-xl font-semibold">{say("listening")}</span>
                    <span className="tabular-nums">{say("seconds_left", { n: Math.max(rec.left, 0) })}</span>
                  </button>
                ) : (
                  <button type="button" disabled={busy}
                    onClick={() => { unlock(); stopPlaying(); void rec.start().then((m) => m !== "listening" && openKeyboard()); }}
                    className="flex min-h-[72px] w-full items-center justify-center gap-3 rounded-full bg-cloth px-5 text-2xl font-semibold text-paper active:bg-ink disabled:opacity-50">
                    <Mic />{say("speak")}
                  </button>
                )}
                <div className="flex justify-between gap-4">
                  <button type="button" className="min-h-12 underline underline-offset-4" onClick={openKeyboard}>{say("type_instead")}</button>
                  {!chat && <button type="button" className="min-h-12 underline underline-offset-4" onClick={() => setAside("get_person_soon")}>{say("get_person")}</button>}
                </div>
                {typing && (
                  <form onSubmit={typed} className="flex gap-2 pb-1">
                    <label className="sr-only" htmlFor="type-box">{say("type_here")}</label>
                    <input id="type-box" ref={typeBox} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000}
                      placeholder={say("type_here")} className="min-h-14 min-w-0 flex-1 rounded border-2 border-ink px-3"
                      inputMode={state.input === "number" ? "numeric" : "text"} />
                    <button type="submit" className="min-h-14 rounded bg-ink px-5 font-semibold text-paper">{say("send")}</button>
                  </form>
                )}
              </>
            )}
          </div>
        </section>
        {state.account && <aside className="hidden pt-8 min-[900px]:block"><div className="sticky top-8"><AccountBook account={state.account} lang={lang} wide /></div></aside>}
      </main>
    </div>
  );
}

function Line({ m, lang, who, playLabel, voiceLabel, untranslated, simulated }: { m: FeedMessage; lang: AppState["me"]["lang"]; who: string;
  playLabel: string; voiceLabel: string; untranslated: string; simulated: string }) {
  const person = m.who === "other"; // a real person's words stand on solid ink, never like Saathi's
  return (
    <li className={`flex items-start gap-2 ${person ? "my-1 flex-col rounded bg-ink p-3 text-xl leading-snug text-paper sm:flex-row" : m.who === "me" ? "text-ink" : ""}`}>
      <span className={`min-w-0 wrap-break-word ${person ? "sm:flex-1" : "flex-1"}`}>
        <span className={person ? "font-semibold" : "sr-only"}>{who}: </span>{m.who === "me" ? "› " : ""}{m.text || voiceLabel}
        {m.data.untranslated === true && <span className="text-base"> ({untranslated})</span>}
        {m.data.simulated === true && <span className="text-sm text-cloth"> ({simulated})</span>}
      </span>
      {m.hasVoice && <button type="button" className="-my-2 min-h-11 shrink-0 px-1 text-base underline underline-offset-4" onClick={() => play(m.id, m.text, lang)}>{playLabel}</button>}
    </li>
  );
}

function Mic() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-8 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round">
      <rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor" stroke="none" /><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3" />
    </svg>
  );
}

function PendingLine({ p, say, onRetry }: { p: Pending; say: (k: TextKey) => string; onRetry: () => void }) {
  return (
    <li className="flex items-center gap-3 text-ink">
      <span className="flex-1">› {p.label || say("voice_note")}</span>
      {p.failed
        ? <button type="button" onClick={onRetry} className="rounded border-2 border-cloth px-3 py-1 text-cloth">{say("send_again")}</button>
        : <span className="text-pencil">{say("one_moment")}</span>}
    </li>
  );
}
