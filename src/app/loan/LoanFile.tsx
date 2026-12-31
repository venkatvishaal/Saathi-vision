// The loan file itself: three questions on screen, then one A4 page. Her answers stay in this component.
import { useState, type ReactNode } from "react";
import type { CheckInput, Field, Lang, SchemeAnswer } from "@/contracts";
import { checkSchemes, findCause, runCheck } from "@/rules";
import { quoteFor, udyamPapers } from "@/rules/schemes";
import { rupees, t } from "@/text";
import { AccountBook } from "@/ui/AccountBook";
import { readLoan, readMonths } from "./answers";
import css from "./loan.module.css";
import { button } from "./look";
import { say, type LoanKey } from "./text";

export interface Business { field: Field | null; district: string | null }

const count = (n: number) => n.toLocaleString("en-IN");
const wholeRupees = (paise: number) => rupees(Math.round(paise / 100) * 100);
const showDate = (date: Date) => date.toLocaleDateString("en-IN", { day: "2-digit", month: "2-digit", year: "numeric" });

export function LoanFile({ lang, business, saved }: { lang: Lang; business: Business; saved: CheckInput }) {
  const [loanTyped, setLoanTyped] = useState(saved.loanPaise === null ? "" : String(saved.loanPaise / 100));
  const [monthsTyped, setMonthsTyped] = useState(String(saved.loanMonths));
  const [hasPan, setHasPan] = useState<boolean | null>(null);
  const s = (key: LoanKey, vars?: Record<string, string | number>) => say(lang, key, vars);

  const loanPaise = readLoan(loanTyped), months = readMonths(monthsTyped);
  // Without a valid number of months there is no instalment to show, so the sum runs without the loan.
  const input: CheckInput = { ...saved, loanPaise: months === null ? null : loanPaise, loanMonths: months ?? saved.loanMonths };
  const result = runCheck(input);
  const profit = result.monthlyProfitPaise;
  const warning = profit < 0 ? "warn_loss" : profit === 0 ? "warn_zero"
    : findCause(result, input.pricePaise, null).code === "LOAN_TOO_BIG" ? "warn_big" : null;

  return (
    <>
      <form className="mb-6 flex flex-col gap-4 rounded border border-rule p-4 print:hidden" onSubmit={(e) => { e.preventDefault(); window.print(); }}>
        <h2 className="text-[26px] leading-snug font-semibold">{s("ask_title")}</h2>
        <NumberBox label={s("ask_loan")} value={loanTyped} onChange={setLoanTyped}
          problem={loanTyped.trim() && loanPaise === null ? s("bad_loan") : null} />
        <NumberBox label={s("ask_months")} value={monthsTyped} onChange={setMonthsTyped} problem={months === null ? s("bad_months") : null} />
        <fieldset>
          <legend className="mb-1">{s("ask_pan")}</legend>
          <div className="flex gap-3">
            {([["yes", true], ["no", false]] as const).map(([key, value]) => (
              <label key={key} className="flex min-h-14 flex-1 items-center gap-3 rounded border-2 border-ink px-4">
                <input type="radio" name="pan" className="size-5" checked={hasPan === value} onChange={() => setHasPan(value)} />{s(key)}
              </label>
            ))}
          </div>
        </fieldset>
        <p className="text-pencil">{s("ask_note")}</p>
        <button type="submit" className={`${button} justify-center bg-ink text-paper`}>{s("print")}</button>
      </form>

      <article className={`${css.sheet} flex flex-col gap-4 print:gap-2`}>
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 border-b-2 border-cloth pb-1">
          <h1 className="text-[26px] font-semibold text-cloth print:text-xl">{s("title")}</h1>
          <p>{s("made_on", { date: showDate(new Date()) })}</p>
        </header>

        <Part title={s("business")}>
          <dl>
            <Line label={s("name")} value={<span className="inline-block w-40 border-b border-ink">&nbsp;</span>} />
            <Line label={s("work")} value={business.field ? t(lang, `field_${business.field}`) : s("not_given")} />
            <Line label={s("place")} value={business.district ?? s("not_given")} wraps />
          </dl>
        </Part>

        <div>
          <AccountBook account={{ unitName: s("unit"), input, result }} lang={lang} />
          <p className="mt-1 text-pencil">{s("cost_note")}</p>
          <p className={`font-semibold ${profit < 0 ? "text-cloth" : ""}`}>
            {s(profit < 0 ? "month_loss" : profit === 0 ? "month_zero" : "month_gain", { units: count(input.unitsPerMonth), amount: rupees(Math.abs(profit)) })}
          </p>
        </div>

        <Part title={s("loan")}>
          <dl>
            <Line label={s("loan_amount")} value={loanPaise === null ? s("not_given") : `₹${rupees(loanPaise)}`} />
            <Line label={s("loan_months")} value={months === null ? s("not_given") : s("months", { n: months })} />
            <Line label={`${s("instalment")} (${s("assumed_rate")})`} value={result.emiPaise === null ? s("not_given") : `₹${wholeRupees(result.emiPaise)}`} />
          </dl>
          {warning && <p className="mt-2 border-l-4 border-cloth pl-3 font-semibold text-cloth">{s(warning)}</p>}
        </Part>

        <Part title={s("papers")}>
          <ul className="list-disc pl-6">
            {udyamPapers.map(({ code, fact }) => (
              <li key={code}>{s(`paper_${code}`)} <SourceLine lang={lang} source={fact} /></li>
            ))}
          </ul>
          <p className="text-pencil">{s("papers_note")}</p>
        </Part>

        <Part title={s("schemes")}>
          {checkSchemes({ loanPaise, field: business.field, hasPan }).map((a) => <Scheme key={a.code} answer={a} lang={lang} />)}
        </Part>

        <footer className="border-t-2 border-ink pt-1 font-semibold">{s("disclaimer")}</footer>
      </article>
    </>
  );
}

function NumberBox({ label, value, onChange, problem }: { label: string; value: string; onChange: (v: string) => void; problem: string | null }) {
  return (
    <label className="flex flex-col gap-1">
      {label}
      <input inputMode="numeric" autoComplete="off" value={value} onChange={(e) => onChange(e.target.value)} aria-invalid={problem !== null}
        className="min-h-14 w-full rounded border-2 border-ink px-4 text-xl tabular-nums" />
      <span role="status" className="text-cloth">{problem}</span>
    </label>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return <section><h2 className="font-semibold">{title}</h2>{children}</section>;
}

/** One ruled line. Only a typed place may wrap, so an amount is never split in two. */
function Line({ label, value, wraps = false }: { label: string; value: ReactNode; wraps?: boolean }) {
  return (
    <div className="flex justify-between gap-4 border-b border-rule py-1 print:py-0.5">
      <dt>{label}</dt><dd className={`text-right tabular-nums ${wraps ? "min-w-0 wrap-anywhere" : "shrink-0"}`}>{value}</dd>
    </div>
  );
}

function Scheme({ answer, lang }: { answer: SchemeAnswer; lang: Lang }) {
  const reasons = answer.status === "need_info" ? answer.missing.map((m) => `missing_${m}`) : [`why_${answer.code}_${answer.status}`];
  return (
    <div className="border-b border-rule py-1">
      <p><strong>{say(lang, `scheme_${answer.code}`)}: {say(lang, `status_${answer.status}`)}.</strong>{" "}
        {reasons.map((key) => say(lang, key as LoanKey)).join(" ")}</p>
      <p lang="en" className="text-pencil">“{quoteFor(answer)}”</p>
      <SourceLine lang={lang} source={answer} />
    </div>
  );
}

function SourceLine({ source, lang }: { source: Pick<SchemeAnswer, "sourceTitle" | "sourceUrl" | "page" | "readOn">; lang: Lang }) {
  return (
    <a href={source.sourceUrl} target="_blank" rel="noreferrer" className="block text-base text-pencil underline print:no-underline print:text-[8pt] print:leading-tight">
      {say(lang, "source", { title: source.sourceTitle, page: source.page, date: showDate(new Date(source.readOn)) })}
    </a>
  );
}
