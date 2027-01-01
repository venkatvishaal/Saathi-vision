"use client";
// The loan file page. Reads the signed-in founder's own rows, so the database's row rules decide what she sees.
import { useCallback, useEffect, useState } from "react";
import { CheckInput, Field, Lang } from "@/contracts";
import { browserClient } from "@/lib/supabase";
import { LoanFile, type Business } from "./LoanFile";
import { button } from "./look";
import { say } from "./text";

type View = { is: "loading" | "signed_out" | "no_check" | "failed" } | { is: "ready"; business: Business; input: CheckInput };

export default function LoanPage() {
  const [view, setView] = useState<View>({ is: "loading" });
  const [lang, setLang] = useState<Lang>("ta");

  const load = useCallback(async () => {
    setView({ is: "loading" });
    try {
      setView(await readOwn(setLang));
    } catch (e) {
      console.error("loan page: could not read her rows", e);
      setView({ is: "failed" });
    }
  }, []);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { document.documentElement.lang = lang; }, [lang]);

  const other: Lang = lang === "ta" ? "en" : "ta";
  return (
    <main className="mx-auto w-full max-w-[210mm] p-4 print:max-w-none print:p-0">
      <nav className="mb-4 flex flex-wrap gap-3 print:hidden">
        <a href="/" className={button}>{say(lang, "back")}</a>
        <button type="button" lang={other} className={button} onClick={() => setLang(other)}>{say(lang, "other_lang")}</button>
      </nav>
      {view.is === "ready" ? <LoanFile lang={lang} business={view.business} saved={view.input} /> : (
        <>
          <h1 className="text-[26px] font-semibold text-cloth">{say(lang, "title")}</h1>
          <p role="status" className="my-4">{say(lang, view.is)}</p>
          {view.is === "failed" && <button type="button" className={button} onClick={() => void load()}>{say(lang, "try_again")}</button>}
        </>
      )}
    </main>
  );
}

/** Her profile and newest check. Throws when a read fails or a saved check is not in the agreed shape. */
async function readOwn(setLang: (lang: Lang) => void): Promise<View> {
  const sb = browserClient();
  const { data: { session }, error } = await sb.auth.getSession();
  if (error) throw error;
  if (!session) return { is: "signed_out" };
  // The ID is from her session, never the address. The row rules refuse any other person's rows.
  const [person, check] = await Promise.all([
    sb.from("people").select("lang, field, district").eq("id", session.user.id).maybeSingle(),
    sb.from("checks").select("input").eq("founder_id", session.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle(),
  ]);
  if (person.error) throw person.error;
  if (check.error) throw check.error;
  if (!person.data) return { is: "signed_out" }; // she signed in but never joined, or her account was deleted
  setLang(Lang.parse(person.data.lang));
  if (!check.data) return { is: "no_check" };
  const business = { field: Field.nullable().parse(person.data.field), district: person.data.district as string | null };
  return { is: "ready", business, input: CheckInput.parse(check.data.input) };
}
