import "server-only";
import type { Lang } from "@/contracts";
import { call, cap, fakeProviders, why } from "./call";

const SARVAM = "https://api.sarvam.ai";
const locale = (lang: Lang) => (lang === "ta" ? "ta-IN" : "en-IN");
// shortcut: Sarvam spend is estimated in rupees (Rs 0.25 a clip, Rs 0.0015 a character); read the real bill weekly.
const CLIP_RUPEES = 0.25, CHAR_RUPEES = 0.0015;
const sarvamCap = () => cap("SARVAM_DAILY_RUPEES", 15);

/** Her recording as text. Null when Sarvam is down or stopped: she is asked to type it. */
export async function toText(audio: Blob, lang: Lang): Promise<string | null> {
  if (fakeProviders()) return fakeHeard(audio);
  try {
    return await call("sarvam", CLIP_RUPEES, sarvamCap(), async (signal) => {
      const form = new FormData();
      form.append("file", audio, audio instanceof File ? audio.name : "voice.webm");
      form.append("model", "saaras:v4");
      form.append("mode", "transcribe");
      form.append("language_code", locale(lang));
      const res = await fetch(`${SARVAM}/speech-to-text`, { method: "POST", headers: { "api-subscription-key": process.env.SARVAM_API_KEY! }, body: form, signal });
      if (!res.ok) throw new Error(`sarvam stt ${res.status} ${(await res.text()).slice(0, 200)}`);
      const { transcript } = await res.json() as { transcript?: string };
      return transcript?.trim() || null;
    });
  } catch (e) {
    console.warn("speech to text skipped:", why(e));
    return null;
  }
}

/** A line spoken as mp3. Null when Sarvam is down or stopped: the phone's own voice, else text. */
export async function toVoice(text: string, lang: Lang): Promise<Uint8Array | null> {
  if (fakeProviders()) return silentWav();
  try {
    return await call("sarvam", text.length * CHAR_RUPEES, sarvamCap(), async (signal) => {
      const res = await fetch(`${SARVAM}/text-to-speech`, {
        method: "POST", signal, headers: { "api-subscription-key": process.env.SARVAM_API_KEY!, "content-type": "application/json" },
        body: JSON.stringify({ text, target_language_code: locale(lang), model: "bulbul:v3", output_audio_codec: "mp3" }),
      });
      if (!res.ok) throw new Error(`sarvam tts ${res.status}`);
      const audio = ((await res.json()) as { audios?: string[] }).audios?.[0];
      if (!audio) throw new Error("sarvam tts empty");
      return Buffer.from(audio, "base64");
    });
  } catch (e) {
    console.warn("text to speech skipped:", why(e));
    return null;
  }
}
export const voiceType = () => (fakeProviders() ? "audio/wav" : "audio/mpeg");

// Fake: a test clip that holds UTF-8 text is "heard" as that text; a real recording gets a fixed line.
async function fakeHeard(audio: Blob): Promise<string> {
  try { return new TextDecoder("utf-8", { fatal: true }).decode(await audio.arrayBuffer()).trim() || "(fake) I make pickles"; }
  catch { return "(fake) I make pickles and they do not sell"; }
}
function silentWav(): Uint8Array {
  const rate = 8000, samples = 800, b = Buffer.alloc(44 + samples);
  b.write("RIFF", 0); b.writeUInt32LE(36 + samples, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate, 28);
  b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(samples, 40); b.fill(128, 44);
  return b;
}
