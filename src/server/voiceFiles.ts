import "server-only";
import { db } from "./db";

const PAGE = 1000; // the most Storage lists or removes at once
const files = () => db.storage.from("voice");

/** Everything in one folder of the voice bucket. A folder inside it has no created_at. */
export async function listAll(folder: string) {
  const all: { name: string; created_at: string | null }[] = [];
  for (;;) {
    const { data, error } = await files().list(folder, { limit: PAGE, offset: all.length, sortBy: { column: "name", order: "asc" } });
    if (error) throw error;
    all.push(...data);
    if (data.length < PAGE) return all;
  }
}

export async function removeAll(paths: string[]) {
  for (let i = 0; i < paths.length; i += PAGE) {
    const { error } = await files().remove(paths.slice(i, i + PAGE));
    if (error) throw error;
  }
}
