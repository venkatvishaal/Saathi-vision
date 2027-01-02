"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { AppState, FeedMessage } from "@/contracts";
import { browserClient } from "@/lib/supabase";
import type { TextKey } from "@/text";

export interface Pending { clientId: string; label: string; text?: string; choice?: string; clip?: Blob; failed: boolean }
export const SAVED = "saathi.pending";
const POLL_MS = 4_000;

const mergeById = (a: FeedMessage[], b: FeedMessage[]) => {
  const seen = new Map(a.map((m) => [m.id, m]));
  for (const m of b) seen.set(m.id, m);
  return [...seen.values()].sort((x, y) => x.id - y.id);
};

/** The conversation: live updates on her private channel, a 4 second check when that drops, and notes kept until sent. */
export function useFeed(first: AppState, onKeyboard: () => void) {
  const [state, setState] = useState(first);
  const [pending, setPending] = useState<Pending[]>([]);
  const [notice, setNotice] = useState<TextKey | null>(null);
  const lastId = useRef(0);
  lastId.current = state.messages.at(-1)?.id ?? 0;

  const take = useCallback((next: AppState) =>
    setState((prev) => ({ ...next, messages: mergeById(prev.messages, next.messages) })), []);

  const refresh = useCallback(async () => {
    const res = await fetch(`/api/state?after=${lastId.current}`).catch(() => null);
    if (res?.status === 401) return location.reload();
    if (res?.ok) take(await res.json());
  }, [take]);

  // Typed notes survive a closed page; a recording stays only while the page is open.
  useEffect(() => {
    const saved = JSON.parse(localStorage.getItem(SAVED) ?? "[]") as Pending[];
    if (saved.length) setPending(saved.map((p) => ({ ...p, failed: true })));
  }, []);
  useEffect(() => {
    localStorage.setItem(SAVED, JSON.stringify(pending.filter((p) => p.failed && !p.clip).map(({ clip: _, ...p }) => p)));
  }, [pending]);

  useEffect(() => {
    const sb = browserClient();
    let timer: ReturnType<typeof setInterval> | null = null;
    const poll = (on: boolean) => {
      if (on && !timer) timer = setInterval(refresh, POLL_MS);
      if (!on && timer) { clearInterval(timer); timer = null; }
    };
    poll(true);
    let channel: ReturnType<typeof sb.channel> | null = null;
    let gone = false; // the page can close (or React re-run this) before the session is read
    (async () => {
      const { data } = await sb.auth.getSession();
      if (data.session) await sb.realtime.setAuth(data.session.access_token);
      if (gone) return;
      channel = sb.channel(`feed:${first.me.id}`, { config: { private: true } })
        .on("broadcast", { event: "message" }, () => void refresh())
        .subscribe((status) => {
          poll(status !== "SUBSCRIBED");
          if (status === "SUBSCRIBED") void refresh();
        });
    })();
    return () => { gone = true; poll(false); if (channel) void sb.removeChannel(channel); };
  }, [first.me.id, refresh]);

  const send = useCallback(async (p: Pending) => {
    setNotice(null);
    setPending((all) => [...all.filter((x) => x.clientId !== p.clientId), { ...p, failed: false }]);
    let res: Response | null = null;
    try {
      if (p.clip) {
        const form = new FormData();
        form.append("clientId", p.clientId);
        form.append("audio", p.clip, "voice");
        res = await fetch("/api/voice", { method: "POST", body: form });
      } else {
        res = await fetch(p.choice ? "/api/choose" : "/api/say", {
          method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify(p.choice ? { clientId: p.clientId, choice: p.choice } : { clientId: p.clientId, text: p.text }),
        });
      }
    } catch { /* offline: kept below */ }
    const drop = () => setPending((all) => all.filter((x) => x.clientId !== p.clientId));
    if (!res) {
      setPending((all) => all.map((x) => (x.clientId === p.clientId ? { ...x, failed: true } : x)));
      return setNotice("offline");
    }
    drop();
    if (res.ok) return take(await res.json());
    if (res.status === 401) return location.reload();
    if (res.status === 503) { setNotice("please_type"); return onKeyboard(); }
    if (res.status === 429) return setNotice("too_fast");
    if (res.status === 409) return refresh();
    setNotice("error");
  }, [take, refresh, onKeyboard]);

  return { state, pending, notice, setNotice, send, take, refresh };
}
