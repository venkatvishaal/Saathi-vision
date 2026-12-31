"use client";
import type { Lang } from "@/contracts";

// One player for the whole page: phones only let a page play sound after a tap, and unlock() runs inside one.
let player: HTMLAudioElement | null = null;
const silence = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=";

export function unlock() {
  player ??= new Audio();
  player.src = silence;
  player.play().catch(() => {});
}

/** Plays Saathi's line. If the server has no voice, the phone's own voice says it, else she reads it. */
export function play(messageId: number, text: string, lang: Lang) {
  player ??= new Audio();
  speechSynthesis?.cancel();
  player.onerror = () => speakLocally(text, lang);
  player.src = `/api/audio/${messageId}`;
  player.play().catch(() => {});
}

export function stopPlaying() { player?.pause(); speechSynthesis?.cancel(); }

function speakLocally(text: string, lang: Lang) {
  if (typeof speechSynthesis === "undefined") return;
  const voice = speechSynthesis.getVoices().find((v) => v.lang.toLowerCase().startsWith(lang));
  if (!voice) return; // text only
  const line = new SpeechSynthesisUtterance(text);
  line.voice = voice; line.lang = voice.lang;
  speechSynthesis.speak(line);
}
