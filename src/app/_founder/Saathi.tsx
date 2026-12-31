"use client";
import { useEffect, useState } from "react";
import type { AppState, Lang } from "@/contracts";
import { browserClient } from "@/lib/supabase";
import { t } from "@/text";
import { SignUp } from "../_helper/SignUp";
import { Founder } from "./Founder";
import { unlock } from "./voice";

type View = "loading" | "lang" | "role" | "helper" | "founder";
const big = "min-h-14 w-full rounded border-2 border-ink px-4 text-xl font-semibold";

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
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 p-6">
      {view === "lang" && (
        <>
          <h1 className="text-[26px] leading-snug">{t("ta", "pick_lang")}<br /><span lang="en">{t("en", "pick_lang")}</span></h1>
          <button type="button" lang="ta" className={big} onClick={() => void pickLang("ta")}>{t("ta", "lang_name")}</button>
          <button type="button" lang="en" className={big} onClick={() => void pickLang("en")}>{t("en", "lang_name")}</button>
        </>
      )}
      {view === "role" && (
        <>
          <h1 className="text-[26px] font-semibold text-cloth">{t(lang, "saathi")}</h1>
          <button type="button" autoFocus className={big} onClick={() => void needHelp()}>{t(lang, "need_help")}</button>
          <button type="button" className={big} onClick={() => setView("helper")}>{t(lang, "can_help")}</button>
        </>
      )}
      <p role="status" className="min-h-7 text-pencil">{view === "loading" ? t(lang, "one_moment") : note ? t(lang, note) : ""}</p>
    </main>
  );
}
