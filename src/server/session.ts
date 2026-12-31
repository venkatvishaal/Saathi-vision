import "server-only";
import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Lang } from "@/contracts";
import { db } from "./db";
import { HttpError } from "./http";

export interface Person {
  id: string; role: "founder" | "helper"; lang: Lang; verified: boolean;
  free_until: string | null; helped_count: number; field: string | null; district: string | null;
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
