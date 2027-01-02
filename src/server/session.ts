import "server-only";
import { timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Field, HelperKind, Lang, Problem } from "@/contracts";
import { db } from "./db";
import { HttpError } from "./http";

export interface Person {
  id: string; role: "founder" | "helper"; lang: Lang; verified: boolean;
  free_until: string | null; helped_count: number; field: string | null; district: string | null;
  display_name: string | null; work_kind: HelperKind; is_demo: boolean; country: string; years: number;
  profession: string | null; role_played: string | null; experience: string | null; sectors: Field[]; solved: Problem[];
}

/** The signed-in person, who must be a helper. */
export async function requireHelper(): Promise<Person> {
  const p = await requirePerson();
  if (p.role !== "helper") throw new HttpError(403, "not_yours");
  return p;
}

/** The signed-in user's ID from the session cookie. Never from the request body. */
export async function requireUserId(): Promise<string> {
  const store = await cookies();
  const auth = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => { for (const c of list) store.set(c.name, c.value, c.options); },
    },
  });
  const { data } = await auth.auth.getUser();
  if (!data.user) throw new HttpError(401, "no_session");
  return data.user.id;
}

export async function requirePerson(): Promise<Person> {
  const id = await requireUserId();
  const { data, error } = await db.from("people").select("*").eq("id", id).maybeSingle();
  if (error) throw error;
  if (!data) throw new HttpError(401, "no_session");
  return data as Person;
}

/** Constant time, and never true when the secret is missing or short. */
function sameSecret(got: string | null, secret = "") {
  const a = Buffer.from(got ?? ""), b = Buffer.from(secret);
  return b.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}
/** Only the team page knows this token. */
export function requireTeam(req: Request) {
  if (!sameSecret(req.headers.get("x-team-token"), process.env.TEAM_TOKEN)) throw new HttpError(401, "no_session");
}
/** Vercel's daily job sends CRON_SECRET as a bearer token. */
export function requireCron(req: Request) {
  if (!sameSecret(req.headers.get("authorization")?.replace(/^Bearer /, "") ?? null, process.env.CRON_SECRET)) throw new HttpError(401, "no_session");
}

/** Per-person limits live in Postgres, so they hold across every server. */
export async function allow(personId: string, action: string, max: number, seconds: number): Promise<boolean> {
  const { data, error } = await db.rpc("allow_action", { p_person: personId, p_action: action, p_max: max, p_seconds: seconds });
  if (error) throw error;
  return data === true;
}
