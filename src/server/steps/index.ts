import "server-only";
import { Field, type AppState, type Choice, type Lang } from "@/contracts";
import { t, type TextKey } from "@/text";
import { understand } from "../understand";

export type Data = Record<string, unknown>;
export interface Turn { text: string | null; choice: string | null; lang: Lang }
export interface Said { key: TextKey; vars?: Record<string, string | number> }
export interface Outcome { step: string; data: Data; say: Said[]; person?: { field?: Field; district?: string } }
export interface Step {
  input: AppState["input"];
  choices: (lang: Lang, data: Data) => Choice[];
  handle: (turn: Turn, data: Data) => Promise<Outcome>;
}

const fieldKey = (f: Field) => `field_${f}` as TextKey;
const yesNo = (lang: Lang): Choice[] => [{ id: "yes", label: t(lang, "yes") }, { id: "no", label: t(lang, "no") }];
const fieldButtons = (lang: Lang): Choice[] => Field.options.map((f) => ({ id: f, label: t(lang, fieldKey(f)) }));
// Short yes and no are read by code, so they need no AI call.
const plainYes = /^\s*(yes|yeah|ok|ஆம்|ஆமா|ஆமாம்|சரி|ஆம் சரி)\s*[.!]?\s*$/iu;
const plainNo = /^\s*(no|nope|இல்லை|இல்ல|வேண்டாம்)\s*[.!]?\s*$/iu;

function toPlace(field: Field, data: Data): Outcome {
  return { step: "PLACE", data: { ...data, field }, say: [{ key: "ask_place" }], person: { field } };
}

/** One entry per step. Code decides where she goes next; the AI only fills the form. */
export const steps: Record<string, Step> = {
  PROBLEM: {
    input: "talk", choices: () => [],
    async handle(turn, data) {
      const form = turn.text ? await understand(turn.text, turn.lang, t("en", "hello")) : null;
      const next = { ...data, problem_words: turn.text, problem: form?.problem ?? null, asked_for: form?.asked_for ?? null,
        summary_en: form?.summary_en ?? null, is_local: form?.is_local ?? null, field_guess: form?.field ?? null };
      return form?.field
        ? { step: "FIELD", data: next, say: [{ key: "check_field", vars: { field: fieldKey(form.field) } }] }
        : { step: "FIELD", data: next, say: [{ key: "ask_field" }] };
    },
  },

  FIELD: {
    input: "talk",
    choices: (lang, data) => (data.field_guess ? yesNo(lang) : fieldButtons(lang)),
    async handle(turn, data) {
      const guess = Field.safeParse(data.field_guess);
      if (guess.success) {
        const plain = turn.choice ?? (turn.text && (plainYes.test(turn.text) ? "yes" : plainNo.test(turn.text) ? "no" : null));
        const form = plain ? null : await understand(turn.text ?? "", turn.lang, t("en", "check_field", { field: fieldKey(guess.data) }));
        if (form?.field && form.field !== guess.data) return toPlace(form.field, data); // "no, I do tailoring"
        const answer = plain ?? form?.intent;
        if (answer === "yes") return toPlace(guess.data, data);
        if (answer === "no") return { step: "FIELD", data: { ...data, field_guess: null }, say: [{ key: "ask_field" }] };
        return { step: "FIELD", data, say: [{ key: "check_field", vars: { field: fieldKey(guess.data) } }] };
      }
      const tapped = Field.safeParse(turn.choice);
      if (tapped.success) return toPlace(tapped.data, data);
      const form = turn.text ? await understand(turn.text, turn.lang, t("en", "ask_field")) : null;
      if (form?.field) return toPlace(form.field, data);
      return { step: "FIELD", data, say: [{ key: "pick_field" }] };
    },
  },

  PLACE: {
    input: "talk", choices: () => [],
    async handle(turn, data) {
      const words = turn.text?.trim() ?? "";
      if (!words) return { step: "PLACE", data, say: [{ key: "not_clear" }] };
      // shortcut: a short answer is taken as the place itself; the AI only trims longer sentences.
      const form = words.split(/\s+/).length > 3 ? await understand(words, turn.lang, t("en", "ask_place")) : null;
      const district = (form?.place ?? words).replace(/[.!?,]+$/, "").slice(0, 60);
      return { step: "ASK_NUMBERS", data: { ...data, district }, say: [{ key: "ask_numbers" }], person: { district } };
    },
  },
};
