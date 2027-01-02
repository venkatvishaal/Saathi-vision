import { Problem, type Lang } from "@/contracts";
import { t, type TextKey } from "@/text";

// One line drawing for each problem, for someone who reads little.
const ICONS: Record<Problem, string> = {
  pricing: "M3 12V4h8l10 10-8 8zM7.5 8.5h.01",
  customers: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21c0-4 3-6 7-6s7 2 7 6M16 3.5a4 4 0 0 1 0 7M18 15c2.5.7 4 2.7 4 6",
  suppliers: "M4.5 17H2V6h12v11H8.5M14 10h4l4 4v3h-2.5M15.5 17H14M6.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4zM17.5 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z",
  money: "M6 4h12M6 9h12M6 4h4a5 5 0 0 1 0 10H6l8 7",
  licences: "M6 2h8l5 5v15H6zM14 2v5h5M9 13h6M9 17h6",
  quality: "M12 3l2.7 5.7 6.3.8-4.6 4.3 1.2 6.2L12 17l-5.6 3 1.2-6.2L3 9.5l6.3-.8z",
  staff: "M10 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM3 21c0-4 3-6 7-6s7 2 7 6M19 8v6M16 11h6",
  family_time: "M3 11l9-8 9 8M5 9.5V21h14V9.5M10 21v-6h4v6",
  competition: "M8 4L4 8l4 4M4 8h13M16 12l4 4-4 4M20 16H7",
  growth: "M3 21h18M6 17v-4M12 17V9M18 17V4",
  technology: "M7 2h10v20H7zM11 18h2",
};
const name = (lang: Lang, p: Problem) => t(lang, `problem_${p}` as TextKey);
export const listOf = (lang: Lang, picked: Problem[]) => picked.map((p) => name(lang, p)).join(", ");

/** Every problem Saathi knows, whatever her work is. She taps hers, and they become her first words to Saathi. */
export function Troubles({ langs, picked, onPick }: { langs: Lang[]; picked: Problem[]; onPick: (picked: Problem[]) => void }) {
  return (
    <div className="flex w-full max-w-xl flex-wrap gap-2 min-[900px]:gap-3">
      {Problem.options.map((p) => {
        const on = picked.includes(p);
        return (
          <button key={p} type="button" aria-pressed={on} onClick={() => onPick(on ? picked.filter((x) => x !== p) : [...picked, p])}
            className={`flex min-h-14 flex-auto items-center gap-2 rounded border-2 px-3 py-1 text-left leading-tight font-medium whitespace-nowrap transition-[background-color,color,scale] duration-150 active:scale-[0.97] motion-reduce:transition-none min-[900px]:min-h-20 min-[900px]:gap-3 min-[900px]:px-5 min-[900px]:text-xl ${on ? "border-ink bg-ink text-paper" : "border-rule bg-paper"}`}>
            <svg aria-hidden="true" viewBox="0 0 24 24" className={`size-7 shrink-0 min-[900px]:size-9 ${on ? "" : "text-cloth"}`} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[p]} /></svg>
            <span>
              {langs.map((l, i) => <span key={l} lang={l} className={`block first-letter:uppercase ${i ? "text-sm font-normal" : ""}`}>{name(l, p)}</span>)}
            </span>
          </button>
        );
      })}
    </div>
  );
}
