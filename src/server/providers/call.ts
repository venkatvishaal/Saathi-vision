import "server-only";
import { db } from "../db";

export const TIMEOUT_MS = 12_000;

export class ProviderError extends Error {
  constructor(readonly reason: "daily_stop" | "failed", cause?: unknown) { super(reason, { cause }); }
}

/** The daily stop lives in Postgres, so it holds across every server. */
export async function spend(provider: string, units: number, dailyCap: number): Promise<boolean> {
  const { data, error } = await db.rpc("spend", { p_provider: provider, p_units: units, p_daily_cap: dailyCap });
  if (error) throw error;
  return data === true;
}

/** Spend, then call with a 12 second timeout; one retry, unless the caller wants it quicker. The caller picks the fallback. */
export async function call<T>(provider: string, units: number, dailyCap: number, fn: (signal: AbortSignal) => Promise<T>,
  { timeoutMs = TIMEOUT_MS, tries = 2 } = {}): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    if (!(await spend(provider, units, dailyCap))) throw new ProviderError("daily_stop");
    try {
      return await fn(AbortSignal.timeout(timeoutMs));
    } catch (e) {
      if (attempt >= tries - 1) throw new ProviderError("failed", e);
    }
  }
}

/** A short reason for the log: the provider's own error, never a key or her words. */
export const why = (e: unknown) => {
  const inner = e instanceof ProviderError && e.cause instanceof Error ? e.cause : e;
  return `${(e as Error).message}: ${(inner as Error).message}`.slice(0, 300);
};
export const fakeProviders = () => process.env.PROVIDERS?.trim().toLowerCase() !== "real"; // a pasted value can carry a space or newline
const cap = (name: string, fallback: number) => Number(process.env[name]) || fallback;
/** The daily stops, in calls or rupees. Raise them in the settings when moving to paid plans. */
export const dailyCaps = () => ({ gemini: cap("GEMINI_DAILY_CALLS", 400), groq: cap("GROQ_DAILY_CALLS", 80), sarvam: cap("SARVAM_DAILY_RUPEES", 15) });
