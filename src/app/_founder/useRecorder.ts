"use client";
import { useRef, useState } from "react";

export const MAX_SECONDS = 28;
type Mic = "idle" | "listening" | "refused" | "missing";

/** Records up to 28 seconds, then hands the clip over. */
export function useRecorder(onClip: (clip: Blob) => void) {
  const [mic, setMic] = useState<Mic>("idle");
  const [left, setLeft] = useState(MAX_SECONDS);
  const rec = useRef<MediaRecorder | null>(null);

  const set = (m: Mic) => (setMic(m), m);
  async function start(): Promise<Mic> {
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") return set("missing");
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e) { return set((e as DOMException).name === "NotFoundError" ? "missing" : "refused"); }
    const type = ["audio/webm;codecs=opus", "audio/mp4", "audio/webm", "audio/ogg"].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream, type ? { mimeType: type } : undefined);
    const chunks: Blob[] = [];
    const started = Date.now();
    const tick = setInterval(() => {
      const s = MAX_SECONDS - Math.floor((Date.now() - started) / 1000);
      setLeft(s);
      if (s <= 0) r.state !== "inactive" && r.stop();
    }, 250);
    r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    r.onstop = () => {
      clearInterval(tick);
      stream.getTracks().forEach((t) => t.stop());
      setMic("idle");
      rec.current = null;
      const clip = new Blob(chunks, { type: r.mimeType || type || "audio/webm" });
      if (clip.size) onClip(clip);
    };
    rec.current = r;
    setLeft(MAX_SECONDS);
    r.start();
    return set("listening");
  }

  const stop = () => { if (rec.current?.state === "recording") rec.current.stop(); };
  return { mic, left, start, stop };
}
