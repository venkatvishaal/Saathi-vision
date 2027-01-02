import { db } from "@/server/db";
import { route } from "@/server/http";
import { requireCron } from "@/server/session";
import { listAll, removeAll } from "@/server/voiceFiles";

const KEEP_MS = 48 * 3_600_000;

/** Once a day (vercel.json): people's voice files older than 48 hours go. "tts" holds Saathi's own lines, so it stays. */
export function GET(req: Request) {
  return route(async () => {
    requireCron(req);
    const cutoff = new Date(Date.now() - KEEP_MS);
    const old: string[] = [];
    // shortcut: one list call per person, fine for hundreds; past a few thousand, go through them in parts.
    for (const folder of await listAll("")) if (folder.name !== "tts")
      for (const f of await listAll(folder.name)) if (f.created_at && new Date(f.created_at) < cutoff) old.push(`${folder.name}/${f.name}`);
    await removeAll(old);
    const { error } = await db.from("messages").update({ voice_path: null }).not("voice_path", "is", null).lt("created_at", cutoff.toISOString());
    if (error) throw error;
    return { deleted: old.length };
  });
}
