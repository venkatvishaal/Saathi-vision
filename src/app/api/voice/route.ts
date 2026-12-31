import { z } from "zod";
import { myChat } from "@/server/chat";
import { db } from "@/server/db";
import { getState, hasMessage } from "@/server/feed";
import { HttpError, route } from "@/server/http";
import { toText } from "@/server/providers/speech";
import { allow, requirePerson } from "@/server/session";
import { takeTurn } from "@/server/talk";

const MAX_BYTES = 4_000_000; // the browser stops recording at 28 seconds, well under this
const types: Record<string, string> = {
  "audio/webm": "webm", "audio/ogg": "ogg", "audio/mp4": "m4a", "audio/x-m4a": "m4a", "audio/aac": "aac",
  "audio/mpeg": "mp3", "audio/wav": "wav", "audio/x-wav": "wav",
};

export function POST(req: Request) {
  return route(async () => {
    const p = await requirePerson();
    const form = await req.formData().catch(() => null);
    const clientId = z.uuid().safeParse(form?.get("clientId"));
    const sent = form?.get("audio");
    if (!clientId.success || !(sent instanceof Blob)) throw new HttpError(400, "bad_input");
    const type = sent.type.split(";")[0]!.trim().toLowerCase(); // Sarvam refuses "audio/webm;codecs=opus"
    const ext = types[type];
    if (!ext) throw new HttpError(400, "bad_input");
    const audio = new File([sent], `voice.${ext}`, { type });
    if (audio.size > MAX_BYTES) throw new HttpError(413, "too_long");
    if (audio.size === 0) throw new HttpError(400, "bad_input");
    if (await hasMessage(p.id, clientId.data)) return getState(p);
    if (!(await allow(p.id, "voice", 10, 60))) throw new HttpError(429, "slow_down");

    const voicePath = `${p.id}/${clientId.data}.${ext}`;
    // In a chat with someone of her language the recording itself is passed on: no speech to text, no speech credit.
    const passOn = (await myChat(p))?.other.lang === p.lang;
    const [saved, text] = await Promise.all([
      db.storage.from("voice").upload(voicePath, audio, { contentType: type, upsert: true }), passOn ? null : toText(audio, p.lang)]);
    if (saved.error) throw saved.error;
    if (!text && !passOn) throw new HttpError(503, "voice_unavailable"); // the page asks her to type it
    return takeTurn(p, { clientId: clientId.data, text: text ?? undefined, voicePath });
  });
}
