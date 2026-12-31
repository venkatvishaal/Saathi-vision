// Risk test: Tamil speech to text and text to speech through Sarvam. Costs well under Rs 1 a run.
// Run: npx tsx --env-file=.env.local scripts/risk-speech.mts [recording ...]
import { readFile, writeFile } from "node:fs/promises";
import { basename, extname } from "node:path";

const key = process.env.SARVAM_API_KEY!;
const files = process.argv.slice(2).length ? process.argv.slice(2) : ["content/private/recoring-1.mp4"];
const types: Record<string, string> = { ".webm": "audio/webm", ".mp4": "audio/mp4", ".m4a": "audio/mp4", ".wav": "audio/wav" };
let ok = true;

for (const path of files) {
  const form = new FormData();
  form.append("file", new Blob([await readFile(path)], { type: types[extname(path)] ?? "application/octet-stream" }), basename(path));
  form.append("model", "saaras:v4");
  form.append("mode", "transcribe");
  form.append("language_code", "ta-IN");
  const res = await fetch("https://api.sarvam.ai/speech-to-text", {
    method: "POST", headers: { "api-subscription-key": key }, body: form, signal: AbortSignal.timeout(30_000),
  });
  const body = await res.json() as { transcript?: string };
  console.log(`STT ${basename(path)} -> ${res.status}`, res.ok ? body.transcript : JSON.stringify(body));
  ok &&= res.ok && !!body.transcript;
}

const sentence = "வணக்கம், நான் சாத்தி. உங்கள் தொழிலைப் பற்றி சொல்லுங்கள்.";
for (const [codec, rate] of [["mp3", undefined], ["wav", 16000]] as const) {
  const res = await fetch("https://api.sarvam.ai/text-to-speech", {
    method: "POST", signal: AbortSignal.timeout(30_000),
    headers: { "api-subscription-key": key, "content-type": "application/json" },
    body: JSON.stringify({ text: sentence, target_language_code: "ta-IN", model: "bulbul:v3", output_audio_codec: codec,
      ...(rate && { speech_sample_rate: rate }) }),
  });
  const body = await res.json() as { audios?: string[] };
  const audio = body.audios?.[0];
  if (res.ok && audio) {
    const out = `content/private/tts.${codec}`;
    await writeFile(out, Buffer.from(audio, "base64"));
    console.log(`TTS ${codec} -> ${res.status}, ${Buffer.from(audio, "base64").length} bytes, saved ${out}`);
  } else {
    console.log(`TTS ${codec} -> ${res.status}`, JSON.stringify(body));
    ok = false;
  }
}
console.log(ok ? "PASS speech both ways" : "FAIL speech");
console.log(`Sarvam used this run: 1 STT clip, TTS ${2 * sentence.length} characters`);
process.exit(ok ? 0 : 1);
