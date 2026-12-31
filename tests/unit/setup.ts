// Shared mocks. Import this first in a test file: a fake database, and a session that tests set with signIn().
import { vi } from "vitest";
import { fakeDb } from "./fakeDb";

export const fake = { db: fakeDb(), user: null as string | null };

vi.mock("@/server/db", () => ({ db: fake.db.client }));
vi.mock("next/headers", () => ({ cookies: async () => ({ getAll: () => [], set: () => {} }) }));
vi.mock("@supabase/ssr", () => ({
  createServerClient: () => ({ auth: { getUser: async () => ({ data: { user: fake.user ? { id: fake.user } : null } }) } }),
}));

export const signIn = (id: string | null) => { fake.user = id; };
export const reset = () => { for (const k of Object.keys(fake.db.tables)) delete fake.db.tables[k]; fake.db.files.clear(); fake.db.log.length = 0; };
export const post = (body: unknown) =>
  new Request("http://test/api", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
