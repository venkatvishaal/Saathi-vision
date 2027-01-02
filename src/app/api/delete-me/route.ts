import { leaveChat } from "@/server/chat";
import { db } from "@/server/db";
import { route } from "@/server/http";
import { requireUserId } from "@/server/session";
import { listAll, removeAll } from "@/server/voiceFiles";

/** Removes her: voice files, stories, then the account, and every row of hers goes with it. Safe to run again if it stops halfway. */
export function POST() {
  return route(async () => {
    const id = await requireUserId();
    await leaveChat(id);
    const mine = (await listAll(id)).map((f) => `${id}/${f.name}`);
    await removeAll([...mine, ...(await spokenCopies(id))]);
    const stories = await db.from("stories").delete().eq("helper_id", id);
    if (stories.error) throw stories.error;
    const { error } = await db.auth.admin.deleteUser(id);
    if (error) throw error;
    return { ok: true };
  });
}

/** Her translated notes, spoken for the people she chatted with, are kept in their folders. */
async function spokenCopies(id: string): Promise<string[]> {
  const chats = await db.from("chats").select("id").or(`founder_id.eq.${id},helper_id.eq.${id}`);
  if (chats.error) throw chats.error;
  if (!chats.data.length) return [];
  const notes = await db.from("messages").select("id, feed_id").in("chat_id", chats.data.map((c) => c.id)).eq("who", "other");
  if (notes.error) throw notes.error;
  return notes.data.filter((m) => m.feed_id !== id).flatMap((m) => ["mp3", "wav"].map((ext) => `${m.feed_id}/note-${m.id}.${ext}`));
}
