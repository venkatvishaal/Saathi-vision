import { createHash } from "node:crypto";
import { db } from "@/server/db";
import { HttpError, route } from "@/server/http";
import { toVoice, voiceType } from "@/server/providers/speech";
import { requirePerson } from "@/server/session";
import { isTextKey, t } from "@/text";

const LINK_SECONDS = 60;

export function GET(_req: Request, ctx: { params: Promise<{ messageId: string }> }) {
  return route(async () => {
    const p = await requirePerson();
    const id = Number((await ctx.params).messageId);
    if (!Number.isSafeInteger(id) || id < 1) throw new HttpError(400, "bad_input");
    const { data: m, error } = await db.from("messages").select("feed_id, who, text_key, voice_path, data").eq("id", id).maybeSingle();
    if (error) throw error;
    if (!m || m.feed_id !== p.id) throw new HttpError(403, "not_yours");

    const files = db.storage.from("voice");
    let path = m.voice_path as string | null;
    if (!path && m.who === "saathi" && m.text_key && isTextKey(m.text_key)) {
      // Saathi's lines are spoken once and kept under tts/, so everyone reuses them.
      const text = t(p.lang, m.text_key, (m.data as { vars?: Record<string, string | number> }).vars);
      const type = voiceType();
      path = `tts/${p.lang}/${createHash("sha256").update(text).digest("hex").slice(0, 32)}.${type === "audio/wav" ? "wav" : "mp3"}`;
      const cached = await files.createSignedUrl(path, LINK_SECONDS);
      if (cached.data) return Response.redirect(cached.data.signedUrl, 302);
      const voice = await toVoice(text, p.lang);
      if (!voice) throw new HttpError(503, "voice_unavailable");
      const up = await files.upload(path, new Blob([voice as Uint8Array<ArrayBuffer>], { type }), { contentType: type, upsert: true });
      if (up.error) throw up.error;
    }
    if (!path) throw new HttpError(400, "bad_input");
    const link = await files.createSignedUrl(path, LINK_SECONDS);
    if (link.error) throw new HttpError(503, "voice_unavailable");
    return Response.redirect(link.data.signedUrl, 302);
  });
}
