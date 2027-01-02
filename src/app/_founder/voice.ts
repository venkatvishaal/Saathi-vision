"use client";
import type { Lang } from "@/contracts";

// One player for the whole page: phones only let a page play sound after a tap, and unlock() runs inside one.
let player: HTMLAudioElement | null = null;
const silence = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function unlock() {
  player ??= new Audio();
  player.src = silence;
  player.play().catch(() => {});
  if (typeof speechSynthesis !== "undefined") speechSynthesis.getVoices(); // Chrome loads the list on the first call, so it is ready when needed
}

let run = 0; // a new play or a stop ends the lines still queued

/** Plays Saathi's line. If the server has no voice, the phone's own voice says it, else she reads it. */
export function play(messageId: number, text: string, lang: Lang) { playAll([{ id: messageId, text }], lang); }

/** Plays several lines one after another, as one turn of Saathi's. */
export function playAll(lines: { id: number; text: string }[], lang: Lang) {
  const mine = ++run;
  player ??= new Audio();
  speechSynthesis?.cancel();
  const next = (i: number) => {
    const line = lines[i];
    if (!line || mine !== run || !player) return;
    const done = () => next(i + 1);
    player.onended = done;
    player.onerror = () => speakLocally(line.text, lang, () => mine === run && done());
    player.src = `/api/audio/${line.id}`;
    player.play().catch(() => {});
  };
  next(0);
}

export function stopPlaying() { run++; player?.pause(); speechSynthesis?.cancel(); }

function speakLocally(text: string, lang: Lang, then: () => void) {
  if (typeof speechSynthesis === "undefined") return then();
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  if (!voice) return then(); // text only
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice; line.lang = voice.lang; line.onend = then;
  speechSynthesis.speak(line);
}
