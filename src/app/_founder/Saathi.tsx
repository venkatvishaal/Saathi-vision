"use client";
import { useEffect, useState } from "react";
import type { AppState, Lang, Problem } from "@/contracts";
import { browserClient } from "@/lib/supabase";
import { t } from "@/text";
import { SignUp } from "../_helper/SignUp";
import { Founder } from "./Founder";
import { listOf, Troubles } from "./Troubles";
import { unlock } from "./voice";

type View = "loading" | "lang" | "role" | "helper" | "founder";
const main = "min-h-16 w-full rounded bg-cloth px-4 py-3 text-xl leading-snug font-semibold text-paper min-[900px]:text-2xl active:bg-ink";
const quiet = "min-h-12 w-full text-lg leading-snug font-medium underline underline-offset-4";

/** First visit: language, then founder or helper. A returning person goes straight to her conversation. */
export function Saathi() {
  const [view, setView] = useState<View>("loading");
  const [lang, setLang] = useState<Lang>("ta");
  const [state, setState] = useState<AppState | null>(null);
  const [fresh, setFresh] = useState(false);
  const [picked, setPicked] = useState<Problem[]>([]);
  const [note, setNote] = useState<"error" | "offline" | null>(null);

  useEffect(() => {
    fetch("/api/state").then(async (res) => {
      if (res.ok) { const s = (await res.json()) as AppState; setState(s); setLang(s.me.lang); setView("founder"); }
      else setView("lang");
    }).catch(() => setView("lang"));
  }, []);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  async function pickLang(l: Lang) {
    unlock();
    setLang(l); setNote(null);
    const sb = browserClient();
    const { data } = await sb.auth.getSession();
    if (!data.session) {
      const { error } = await sb.auth.signInAnonymously();
      if (error) return setNote(navigator.onLine ? "error" : "offline");
    }
    setView("role");
  }

  async function needHelp() {
    unlock(); setNote(null);
    const res = await fetch("/api/join", { method: "POST", headers: { "content-type": "application/json" },
      body: JSON.stringify({ role: "founder", lang }) }).catch(() => null);
    if (!res?.ok) return setNote(res ? "error" : "offline");
    setState(await res.json()); setFresh(true); setView("founder");
  }

  if (view === "founder" && state) return <Founder first={state} fresh={fresh} opening={fresh && state.me.role === "founder" && picked.length ? t(lang, "my_trouble", { list: listOf(lang, picked) }) : undefined} />;
  if (view === "helper") return (
    <main className="mx-auto w-full max-w-md p-6">
      <SignUp lang={lang} onJoined={(s) => { setState(s); setFresh(true); setView("founder"); }} />
    </main>
  );
  const status = <p role="status" className="text-pencil">{view === "loading" ? t(lang, "one_moment") : note ? t(lang, note) : ""}</p>;
  // A returning person waits here for a moment, so it shows no opening she would then lose.
  if (view === "loading") return <main className="flex min-h-dvh flex-col items-center justify-center gap-2"><p className="text-6xl font-bold text-cloth">{t(lang, "saathi")}</p>{status}</main>;
  const picking = view === "lang";
  return (
    <main className="flex min-h-dvh flex-col min-[900px]:grid min-[900px]:grid-cols-2">
      <div className="contents min-[900px]:flex min-[900px]:flex-col min-[900px]:justify-center min-[900px]:gap-8 min-[900px]:px-[max(2rem,calc(50vw-38rem))] min-[900px]:pr-12">
        <div className="px-4 pt-4 min-[900px]:px-0">
          <p className="text-2xl font-bold text-cloth min-[900px]:text-4xl">{t(lang, "saathi")}</p>
          <h1 className="mt-1 text-[32px] leading-tight font-bold min-[900px]:mt-6 min-[900px]:text-[56px]">{t(lang, "cover_ask")}</h1>
          <p className="text-lg min-[900px]:mt-2 min-[900px]:text-2xl">{t(lang, "cover_tap")}</p>
          {picking && <p lang="en" className="leading-snug min-[900px]:mt-2 min-[900px]:text-xl">{t("en", "cover_ask")} {t("en", "cover_tap")}</p>}
        </div>
        <div className="sticky bottom-0 order-4 mt-auto border-t-2 border-rule bg-paper px-4 py-2 min-[900px]:static min-[900px]:order-none min-[900px]:mt-0 min-[900px]:border-0 min-[900px]:p-0">
          <p aria-live="polite" className={picked.length ? "pb-2 text-lg leading-snug font-medium" : ""}>{picked.length ? t(lang, "cover_start", { list: listOf(lang, picked) }) : ""}</p>
          {picking ? (
            <div className="grid grid-cols-2 gap-3">
              <h2 className="sr-only">{t("ta", "pick_lang")} <span lang="en">{t("en", "pick_lang")}</span></h2>
              <button type="button" lang="ta" className={main} onClick={() => void pickLang("ta")}>{t("ta", "lang_name")}</button>
              <button type="button" lang="en" className={main} onClick={() => void pickLang("en")}>{t("en", "lang_name")}</button>
            </div>
          ) : (
            <>
              <button type="button" autoFocus className={main} onClick={() => void needHelp()}>{t(lang, "need_help")}</button>
              <button type="button" className={quiet} onClick={() => setView("helper")}>{t(lang, "can_help")}</button>
            </>
          )}
          {status}
        </div>
        <div className="order-3 flex flex-col gap-2 px-4 py-4 min-[900px]:order-none min-[900px]:p-0">
          <p className="text-lg leading-snug">{t(lang, "promise")}</p>
          <p className="text-pencil">{t(lang, "cover_trust")}</p>
          {picking && <p lang="en" className="text-pencil">{t("en", "promise")} {t("en", "cover_trust")}</p>}
        </div>
      </div>
      <div className="order-2 mt-3 flex justify-center bg-page px-4 py-3 min-[900px]:mt-0 min-[900px]:items-center min-[900px]:px-12">
        <Troubles langs={picking ? ["ta", "en"] : [lang]} picked={picked} onPick={setPicked} />
      </div>
    </main>
  );
}
