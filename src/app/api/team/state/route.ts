import type { TeamState } from "@/contracts";
import { db } from "@/server/db";
import { profileOf } from "@/server/feed";
import { route } from "@/server/http";
import { dailyCaps } from "@/server/providers/call";
import { requireTeam } from "@/server/session";

/** Everything the team page shows. The newest 200 of each. */
export function GET(req: Request) {
  return route(async (): Promise<TeamState> => {
    requireTeam(req);
    const newest = { ascending: false }, one = (table: string) => ({ referencedTable: table });
    const [helpers, stories, founders, usage] = await Promise.all([
      db.from("people").select("id, display_name, work_kind, field, district, country, years, profession, role_played, experience, sectors, solved, verified, is_demo").eq("role", "helper")
        .order("created_at", newest).limit(200),
      db.from("stories").select("id, helper_id, kind, field, problem, stage, text_en, text_ta, teller_name, worked_count, is_demo, approved")
        .order("created_at", newest).limit(200),
      // The named links are needed: offers and chats also join people to requests.
      db.from("people").select("id, field, district, conversations(step), checks(cause), requests!requests_founder_id_fkey(status), "
        + "followups!followups_founder_id_fkey(outcome, simulated)").eq("role", "founder").order("created_at", newest).limit(200)
        .order("created_at", { ...newest, ...one("checks") }).limit(1, one("checks"))
        .order("created_at", { ...newest, ...one("requests") }).limit(1, one("requests"))
        .order("due_at", { ...newest, ...one("followups") }).limit(1, one("followups")),
      db.from("usage_daily").select("provider, units").eq("day", new Date().toISOString().slice(0, 10)),
    ]);
    for (const r of [helpers, stories, founders, usage]) if (r.error) throw r.error;
    type Founder = Pick<TeamState["founders"][number], "id" | "field" | "district"> & { conversations: { step: string } | null;
      checks: { cause: TeamState["founders"][number]["cause"] }[]; requests: { status: string }[]; followups: { outcome: string | null; simulated: boolean }[] };
    return {
      helpers: helpers.data!.map((h) => ({ id: h.id, name: h.display_name, workKind: h.work_kind, field: h.field, district: h.district,
        verified: h.verified, isDemo: h.is_demo, country: h.country, years: h.years, profile: profileOf(h) })),
      stories: stories.data!.map((s) => ({ id: s.id, helperId: s.helper_id, kind: s.kind, field: s.field, problem: s.problem, stage: s.stage,
        textEn: s.text_en, textTa: s.text_ta, tellerName: s.teller_name, workedCount: s.worked_count, isDemo: s.is_demo, approved: s.approved })),
      founders: (founders.data as unknown as Founder[]).map((f) => ({ id: f.id, field: f.field, district: f.district,
        step: f.conversations?.step ?? "PROBLEM", cause: f.checks[0]?.cause ?? null, request: f.requests[0]?.status ?? null,
        outcome: f.followups[0]?.outcome ?? null, simulated: f.followups[0]?.simulated ?? false })),
      usage: Object.entries(dailyCaps()).map(([provider, cap]) => ({ provider, cap,
        units: Number(usage.data!.find((u) => u.provider === provider)?.units ?? 0) })),
    };
  });
}
