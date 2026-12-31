"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AppState, FeedMessage } from "@/contracts";
import { t, type TextKey } from "@/text";
import { useFeed, type Pending } from "./useFeed";
import { useRecorder } from "./useRecorder";
import { AccountBook } from "@/ui/AccountBook";
import { play, playAll, stopPlaying, unlock } from "./voice";

const big = "min-h-14 w-full rounded border-2 border-ink px-4 text-left text-lg font-medium";

export function Founder({ first, fresh }: { first: AppState; fresh: boolean }) {
  const lang = first.me.lang;
  const say = (k: TextKey, vars?: Record<string, string | number>) => t(lang, k, vars);
  const [typing, setTyping] = useState(false);
  const [draft, setDraft] = useState("");
  const [sound, setSound] = useState(true);
  const [aside, setAside] = useState<TextKey | null>(null);
  const typeBox = useRef<HTMLInputElement>(null);
  const openKeyboard = useCallback(() => { setTyping(true); setTimeout(() => typeBox.current?.focus(), 0); }, []);
  const { state, pending, notice, send } = useFeed(first, openKeyboard);
  const rec = useRecorder((clip) => void send({ clientId: crypto.randomUUID(), label: "", clip, failed: false }));

  // Speak each new line from Saathi once, in order. On reopening the page, old lines stay quiet.
  const spoken = useRef(fresh ? 0 : (first.messages.at(-1)?.id ?? 0));
  useEffect(() => {
    const lines = state.messages.filter((m) => m.who === "saathi" && m.hasVoice && m.id > spoken.current);
    if (!lines.length) return;
    spoken.current = lines.at(-1)!.id;
    if (sound) playAll(lines, lang);
  }, [state.messages, sound, lang]);

  const current = state.messages.findLast((m) => m.who === "saathi");
  const earlier = state.messages.filter((m) => m !== current);
  const talk = state.input !== "none";
  const busy = pending.some((p) => !p.failed);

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

      <main className="mx-auto w-full max-w-xl flex-1 px-4 pb-8 min-[900px]:grid min-[900px]:max-w-6xl min-[900px]:grid-cols-[1fr_24rem] min-[900px]:gap-8">
        <section aria-label={say("saathi")} className="flex flex-col gap-4 pt-4 min-[900px]:max-w-2xl">
          <ol className="flex flex-col gap-2 text-pencil">
            {earlier.map((m) => <Line key={m.id} m={m} lang={lang} who={say(m.who === "me" ? "you" : "saathi")} playLabel={say("play")} />)}
            {pending.map((p) => <PendingLine key={p.clientId} p={p} say={say} onRetry={() => void send(p)} />)}
          </ol>

          {state.account && <div className="min-[900px]:hidden"><AccountBook account={state.account} lang={lang} /></div>}

          {current && (
            <div aria-live="polite" className="flex items-start gap-3 border-t border-rule pt-4">
              <p className="flex-1 text-[26px] leading-snug">{current.text}</p>
              {current.hasVoice && (
                <button type="button" className="shrink-0 rounded border-2 border-ink px-3 py-2"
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

          <p role="status" className="min-h-7 text-pencil">
            {busy ? say("one_moment") : notice ? say(notice)
              : rec.mic === "refused" ? say("mic_refused") : rec.mic === "missing" ? say("mic_missing") : aside ? say(aside) : ""}
          </p>

          {talk && (
            <>
              <div className="flex justify-center">
                {rec.mic === "listening" ? (
                  <button type="button" onClick={rec.stop}
                    className="flex size-[88px] flex-col items-center justify-center rounded-full bg-cloth text-paper">
                    <span className="font-semibold">{say("listening")}</span>
                    <span className="text-sm">{say("seconds_left", { n: Math.max(rec.left, 0) })}</span>
                  </button>
                ) : (
                  <button type="button" disabled={busy}
                    onClick={() => { unlock(); stopPlaying(); void rec.start().then((m) => m !== "listening" && openKeyboard()); }}
                    className="size-[88px] rounded-full border-4 border-cloth bg-paper text-lg font-semibold text-cloth disabled:opacity-50">
                    {say("speak")}
                  </button>
                )}
              </div>
              <div className="flex justify-between gap-4">
                <button type="button" className="py-2 underline underline-offset-4" onClick={openKeyboard}>{say("type_instead")}</button>
                <button type="button" className="py-2 underline underline-offset-4" onClick={() => setAside("get_person_soon")}>{say("get_person")}</button>
              </div>
              {typing && (
                <form onSubmit={typed} className="flex gap-2">
                  <label className="sr-only" htmlFor="type-box">{say("type_here")}</label>
                  <input id="type-box" ref={typeBox} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={2000}
                    placeholder={say("type_here")} className="min-h-14 flex-1 rounded border-2 border-ink px-3"
                    inputMode={state.input === "number" ? "numeric" : "text"} />
                  <button type="submit" className="min-h-14 rounded bg-ink px-5 font-semibold text-paper">{say("send")}</button>
                </form>
              )}
            </>
          )}
        </section>
        {state.account && <aside className="hidden pt-4 min-[900px]:block"><AccountBook account={state.account} lang={lang} /></aside>}
      </main>
    </div>
  );
}

function Line({ m, lang, who, playLabel }: { m: FeedMessage; lang: AppState["me"]["lang"]; who: string; playLabel: string }) {
  return (
    <li className={`flex items-start gap-2 ${m.who === "me" ? "text-ink" : ""}`}>
      <span className="flex-1"><span className="sr-only">{who}: </span>{m.who === "me" ? "› " : ""}{m.text}</span>
      {m.hasVoice && <button type="button" className="shrink-0 text-sm underline" onClick={() => play(m.id, m.text, lang)}>{playLabel}</button>}
    </li>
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
