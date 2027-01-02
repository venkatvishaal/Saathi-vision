// The agreement between persons A, B and C. Change docs/API.md and tell the others before editing this file.
import { z } from "zod";

export const Lang = z.enum(["ta", "en"]);
export type Lang = z.infer<typeof Lang>;

export const Field = z.enum(["food", "farming", "tailoring", "beauty", "retail", "crafts", "repair",
  "transport", "education", "health", "digital", "manufacturing", "technology", "finance", "other"]);
export type Field = z.infer<typeof Field>;

export const HelpKind = z.enum(["money", "advice", "marketing", "licences", "product"]);
export type HelpKind = z.infer<typeof HelpKind>;

export const Problem = z.enum(["pricing", "customers", "suppliers", "money", "licences", "quality",
  "staff", "family_time", "competition", "growth", "technology"]);
export type Problem = z.infer<typeof Problem>;

/** What a helper is. "other" adds a profession in their own words. */
export const HelperKind = z.enum(["founder", "cofounder", "banker", "finance", "marketing", "other"]);
export type HelperKind = z.infer<typeof HelperKind>;

export const Stage = z.enum(["idea", "new", "running", "growing"]);
export type Stage = z.infer<typeof Stage>;

export const CauseCode = z.enum(["BELOW_MATERIALS", "BELOW_COST", "LOAN_TOO_BIG", "THIN_MARGIN", "NEEDS_MONEY", "AS_ASKED"]);
export type CauseCode = z.infer<typeof CauseCode>;

/** All money is in paise, as whole numbers, so sums never pick up rounding errors. */
export const CheckInput = z.object({
  pricePaise: z.int().min(0).max(1_000_000_000),
  materialPaise: z.int().min(0).max(1_000_000_000),
  packagingPaise: z.int().min(0).max(1_000_000_000),
  monthlyFixedPaise: z.int().min(0).max(10_000_000_000),
  unitsPerMonth: z.int().min(1).max(1_000_000),
  loanPaise: z.int().min(0).max(10_000_000_000).nullable(),
  loanMonths: z.int().min(1).max(84),
});
export type CheckInput = z.infer<typeof CheckInput>;

export interface CheckResult {
  fixedEachPaise: number;
  fullCostPaise: number;
  perUnitPaise: number; // price minus full cost
  monthlyProfitPaise: number;
  breakEvenUnits: number | null;
  suggestedPricePaise: number | null; // only when perUnitPaise is under zero
  emiPaise: number | null;
}
export interface Cause { code: CauseCode; kind: HelpKind; problem: Problem }

// Person B: src/rules
export type RunCheck = (input: CheckInput) => CheckResult;
export type FindCause = (result: CheckResult | null, pricePaise: number | null, askedFor: HelpKind | null) => Cause;
export type NumberInWords = (n: number, lang: Lang) => string;
export interface SchemeAnswer {
  code: "mudra_shishu" | "udyam"; status: "likely" | "no" | "need_info"; missing: string[];
  sourceTitle: string; sourceUrl: string; page: string; readOn: string;
}
export type CheckSchemes = (facts: { loanPaise: number | null; field: Field | null; hasPan: boolean | null }) => SchemeAnswer[];

// Person C: src/stories
export interface Story {
  id: string; helperId: string | null; kind: "story" | "lesson"; field: Field; problem: Problem; stage: Stage;
  textEn: string; textTa: string; tellerName: string | null; workedCount: number; isDemo: boolean;
}
export interface StoryHit { story: Story; reason: "same_field" | "other_field" | "lesson" }
/** Pure ranking over approved stories the server already fetched. */
export type PickStory = (stories: Story[], want: { problem: Problem; field: Field | null; skipIds: string[] }) => StoryHit | null;

// Person A: what the AI may fill in. It never decides anything.
export const Understood = z.object({
  intent: z.enum(["answer", "yes", "no", "ask_person", "question", "repeat", "stop", "other"]),
  number: z.number().nullable(),
  field: Field.nullable(),
  asked_for: HelpKind.nullable(),
  problem: Problem.nullable(),
  is_local: z.boolean().nullable(),
  place: z.string().max(60).nullable(),
  summary_en: z.string().max(200).nullable(),
});
export type Understood = z.infer<typeof Understood>;

// What the screens draw. Person A builds it, persons A and C read it.
export interface FeedMessage {
  id: number; who: "me" | "saathi" | "other"; kind: "text" | "account" | "story" | "request" | "notice";
  text: string; original: string | null; hasVoice: boolean; data: Record<string, unknown>; at: string;
}
/** What a helper says they did and solved. Used for matching only once the team has verified them. */
export interface HelperProfile { workKind: HelperKind; profession: string | null; rolePlayed: string | null; experience: string | null; sectors: Field[]; solved: Problem[] }
export interface Choice { id: string; label: string }
export interface AccountView { unitName: string; input: CheckInput; result: CheckResult }
export interface AppState {
  me: { id: string; role: "founder" | "helper"; lang: Lang; verified: boolean; freeUntil: string | null; helpedCount: number };
  profile: HelperProfile | null; // null for a founder
  step: string; choices: Choice[]; input: "talk" | "number" | "none";
  messages: FeedMessage[];
  account: AccountView | null;
  request: { id: string; status: "asking" | "connected" | "closed" | "expired"; asked: number; expiresAt: string } | null;
  chat: { id: string; otherField: Field | null; otherDistrict: string | null; sameLanguage: boolean } | null;
  offers: { requestId: string; field: Field | null; district: string | null; summary: string; why: string[]; expiresAt: string }[];
}
export interface TeamState {
  helpers: { id: string; name: string | null; workKind: string; field: Field | null; district: string | null; verified: boolean; isDemo: boolean;
    country: string; years: number; profile: HelperProfile }[];
  stories: (Story & { approved: boolean })[];
  founders: { id: string; field: Field | null; district: string | null; step: string; cause: CauseCode | null; request: string | null; outcome: string | null; simulated: boolean }[];
  usage: { provider: string; units: number; cap: number }[];
}
