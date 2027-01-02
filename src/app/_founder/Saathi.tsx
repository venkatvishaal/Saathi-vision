"use client";
import { useEffect, useState } from "react";
import type { AppState, Lang } from "@/contracts";
import { browserClient } from "@/lib/supabase";
import { t } from "@/text";
import { SignUp } from "../_helper/SignUp";
import { Founder } from "./Founder";
import { unlock } from "./voice";

type View = "loading" | "lang" | "role" | "helper" | "founder";
const big = "min-h-16 w-full rounded bg-paper px-5 py-3 text-left text-2xl leading-snug font-semibold text-cloth active:bg-rule";

/** First visit: language, then founder or helper. A returning person goes straight to her conversation. */
export function Saathi() {
  const [view, setView] = useState<View>("loading");
  const [lang, setLang] = useState<Lang>("ta");
  const [state, setState] = useState<AppState | null>(null);
  const [fresh, setFresh] = useState(false);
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

  if (view === "founder" && state) return <Founder first={state} fresh={fresh} />;
  if (view === "helper") return (
    <main className="mx-auto w-full max-w-md p-6">
      <SignUp lang={lang} onJoined={(s) => { setState(s); setFresh(true); setView("founder"); }} />
    </main>
  );
  return (
    <main className="min-h-dvh bg-cloth text-paper">
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col justify-between gap-10 px-6 pt-14 pb-10 min-[900px]:grid min-[900px]:grid-cols-[1fr_22rem] min-[900px]:items-center min-[900px]:gap-16">
      <div>
        <h1 className="text-[clamp(4.5rem,25vw,9rem)] leading-[1.15] font-bold">{t(lang, "saathi")}</h1>
        {view === "role" ? <p className="mt-4 max-w-md text-2xl leading-snug">{t(lang, "promise")}</p> : (
          <>
            <p lang="ta" className="mt-4 max-w-md text-xl leading-snug">{t("ta", "promise")}</p>
            <p lang="en" className="mt-4 max-w-md text-xl leading-snug">{t("en", "promise")}</p>
          </>
        )}
      </div>
      <div className="flex flex-col gap-3">
      {view === "lang" && (
        <>
          <h2 className="sr-only">{t("ta", "pick_lang")} <span lang="en">{t("en", "pick_lang")}</span></h2>
          <button type="button" lang="ta" className={big} onClick={() => void pickLang("ta")}>{t("ta", "lang_name")}</button>
          <button type="button" lang="en" className={big} onClick={() => void pickLang("en")}>{t("en", "lang_name")}</button>
        </>
      )}
      {view === "role" && (
        <>
          <button type="button" autoFocus className={big} onClick={() => void needHelp()}>{t(lang, "need_help")}</button>
          <button type="button" className={big} onClick={() => setView("helper")}>{t(lang, "can_help")}</button>
        </>
      )}
      <p role="status" className="min-h-7">{view === "loading" ? t(lang, "one_moment") : note ? t(lang, note) : ""}</p>
      </div>
      </div>
    </main>
  );
}
