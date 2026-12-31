import "server-only";
import type { Field, Lang, Problem } from "@/contracts";
import { db } from "./db";

export interface Candidate {
  id: string; lang: Lang; work_kind: string; field: string | null; district: string | null; state: string | null; country: string | null;
  years: number; asked_count: number; helped_count: number; stories?: { problem: string; approved: boolean }[] | null;
}
export interface Want {
  kind: "money" | "advice"; field: Field | null; problem: Problem | null; isLocal: boolean;
  district: string | null; state: string | null; country: string | null;
}
export type Why = "same_field" | "related_field" | "solved" | "near" | "experienced";
export interface Picked { id: string; lang: Lang; why: Why[]; asked: number }

const RELATED: [Field, Field][] = [["food", "farming"], ["food", "retail"], ["tailoring", "crafts"], ["tailoring", "beauty"], ["repair", "manufacturing"]];
export const related = (f: Field): Field[] => RELATED.flatMap(([a, b]) => (a === f ? [b] : b === f ? [a] : []));

/** One query, at most 200 rows: verified helpers who are free now and not in an open chat. Code ranks them. */
export async function findHelpers(kind: Want["kind"], field: Field | null): Promise<Candidate[]> {
  let q = db.from("people")
    .select("id, lang, work_kind, field, district, state, country, years, asked_count, helped_count, stories(problem, approved), chats!chats_helper_id_fkey(id)")
    .eq("role", "helper").eq("verified", true).gt("free_until", new Date().toISOString())
    .is("chats.ended_at", null).is("chats", null) // keep only open chats, then only people with none
    .eq("work_kind", kind === "money" ? "banker" : "founder");
  if (kind === "advice" && field) q = q.in("field", [field, ...related(field)]);
  const { data, error } = await q.limit(200);
  if (error) throw error;
  return data as unknown as Candidate[];
}

// shortcut: places are compared as lowercase free text, so "மதுரை" and "Madurai" differ; use a district list past 100 users.
const same = (a: string | null, b: string | null) => !!a?.trim() && !!b?.trim() && a.trim().toLowerCase() === b.trim().toLowerCase();
const distance = (c: Candidate, w: Want) =>
  same(c.district, w.district) ? 0 : same(c.state, w.state) ? 1 : same(c.country, w.country) ? 2 : 3;

/** Points are only for ordering. A founder sees the reasons, never the points. */
export function rankHelpers(list: Candidate[], w: Want, take = 3): Picked[] {
  const scored = list.map((c) => {
    const why: Why[] = [];
    let points = 0;
    if (w.field && c.field === w.field) { points += 40; why.push("same_field"); }
    else if (w.field && related(w.field).includes(c.field as Field)) { points += 20; why.push("related_field"); }
    if (w.problem && c.stories?.some((s) => s.approved && s.problem === w.problem)) { points += 25; why.push("solved"); }
    points += Math.min(c.years, 10);
    if (c.years >= 5) why.push("experienced");
    points += c.asked_count > 0 ? Math.min(10, (c.helped_count / c.asked_count) * 10) : 5;
    const far = distance(c, w);
    if (far === 0) why.push("near");
    return { c, points, far, why };
  });
  scored.sort((a, b) => (w.isLocal ? a.far - b.far : 0) || b.points - a.points || (a.c.id < b.c.id ? -1 : a.c.id > b.c.id ? 1 : 0));
  return scored.slice(0, take).map(({ c, why }) => ({ id: c.id, lang: c.lang, why, asked: c.asked_count }));
}
