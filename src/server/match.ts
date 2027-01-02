import "server-only";
import type { Field, HelperKind, Lang, Problem } from "@/contracts";
import { db } from "./db";

export interface Candidate {
  id: string; lang: Lang; work_kind: string; field: string | null; district: string | null; state: string | null; country: string | null;
  years: number; asked_count: number; helped_count: number; stories?: { problem: string; approved: boolean }[] | null;
  sectors?: string[] | null; solved?: string[] | null; // confirmed by her, checked by the team
}
export interface Want {
  kind: "money" | "advice"; field: Field | null; problem: Problem | null; isLocal: boolean;
  district: string | null; state: string | null; country: string | null;
}
export type Why = "same_field" | "related_field" | "solved" | "similar" | "profession" | "near" | "experienced";
export interface Picked { id: string; lang: Lang; why: Why[]; asked: number }

const RELATED: [Field, Field][] = [["food", "farming"], ["food", "retail"], ["tailoring", "crafts"], ["tailoring", "beauty"], ["repair", "manufacturing"],
  ["technology", "digital"], ["technology", "finance"]];
export const related = (f: Field): Field[] => RELATED.flatMap(([a, b]) => (a === f ? [b] : b === f ? [a] : []));

// Problems close enough that solving one helps with the other.
const SIMILAR: [Problem, Problem][] = [["pricing", "money"], ["pricing", "competition"], ["pricing", "suppliers"], ["customers", "competition"],
  ["customers", "growth"], ["money", "growth"], ["suppliers", "quality"], ["staff", "family_time"], ["staff", "growth"], ["technology", "quality"]];
export const similar = (a: string, b: string) => SIMILAR.some(([x, y]) => (x === a && y === b) || (x === b && y === a));

export const similarTo = (p: Problem): Problem[] => SIMILAR.flatMap(([x, y]) => (x === p ? [y] : y === p ? [x] : []));

// What a profession knows without having run such a business.
const KNOWS: Partial<Record<HelperKind, Problem[]>> = { marketing: ["customers", "competition", "growth"], finance: ["pricing", "money"] };

/** One query: verified helpers who are free now and not in an open chat. rankHelpers decides who fits. */
export async function findHelpers(): Promise<Candidate[]> {
  // shortcut: reads at most 200 free helpers, in no set order; filter by problem in the query when more are free at once.
  const { data, error } = await db.from("people")
    .select("id, lang, work_kind, field, district, state, country, years, asked_count, helped_count, sectors, solved, stories(problem, approved), chats!chats_helper_id_fkey(id)")
    .eq("role", "helper").eq("verified", true).gt("free_until", new Date().toISOString())
    .is("chats.ended_at", null).is("chats", null) // keep only open chats, then only people with none
    .limit(200);
  if (error) throw error;
  return data as unknown as Candidate[];
}

/** Is any verified bank person signed up, free now or not? */
export async function hasBanker(): Promise<boolean> {
  const { data, error } = await db.from("people").select("id").eq("role", "helper").eq("verified", true).eq("work_kind", "banker").limit(1);
  if (error) throw error;
  return data.length > 0;
}

// shortcut: places are compared as lowercase free text, so "மதுரை" and "Madurai" differ; use a district list past 100 users.
const same = (a: string | null, b: string | null) => !!a?.trim() && !!b?.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
const distance = (c: Candidate, w: Want) =>
  same(c.district, w.district) ? 0 : same(c.state, w.state) ? 1 : same(c.country, w.country) ? 2 : 3;

/**
 * From any country. The right people first: for advice, someone in her field who solved this problem; for money, bank and finance people.
 * Only when none of them is free: people from any field who solved the same or a similar problem (a checked profile or an approved story),
 * and, for advice, people whose profession covers it and founders in the same or related work. Points order people inside a group and are never shown.
 */
export function rankHelpers(list: Candidate[], w: Want, take = 3): Picked[] {
  const scored = list.flatMap((c) => {
    const why: Why[] = [];
    let points = 0;
    const told = [...(c.solved ?? []), ...(c.stories ?? []).filter((s) => s.approved).map((s) => s.problem)];
    const solved = !!w.problem && told.includes(w.problem), close = !solved && told.some((p) => similar(p, w.problem ?? ""));
    const banker = c.work_kind === "banker";
    const works = [c.field, ...(c.sectors ?? [])], sameField = !!w.field && works.includes(w.field);
    const nearField = !sameField && !!w.field && related(w.field).some((f) => works.includes(f));
    const knows = !!w.problem && !!KNOWS[c.work_kind as HelperKind]?.includes(w.problem);
    const runs = c.work_kind === "founder" || c.work_kind === "cofounder";
    const right = w.kind === "money" ? banker || c.work_kind === "finance" : !banker && solved && sameField;
    const fits = right || (!banker && (solved || close || (w.kind === "advice" && (knows || (runs && (!w.field || sameField || nearField))))));
    if (!fits) return [];
    if (sameField) { points += 40; why.push("same_field"); }
    else if (nearField) { points += 20; why.push("related_field"); }
    if (solved) { points += 50; why.push("solved"); }
    else if (close) { points += 30; why.push("similar"); }
    if (knows) { points += 35; why.push("profession"); }
    points += Math.min(c.years, 10);
    if (c.years >= 5) why.push("experienced");
    points += c.asked_count > 0 ? Math.min(10, (c.helped_count / c.asked_count) * 10) : 5;
    const far = distance(c, w);
    if (far === 0) why.push("near");
    return [{ c, points, far, why, right }];
  });
  const group = scored.some((s) => s.right) ? scored.filter((s) => s.right) : scored;
  group.sort((a, b) => (w.isLocal ? a.far - b.far : 0) || b.points - a.points || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
  return group.slice(0, take).map(({ c, why }) => ({ id: c.id, lang: c.lang, why, asked: c.asked_count }));
}
