import "server-only";
import type { z } from "zod";

export class HttpError extends Error {
  constructor(readonly status: number, readonly code: string) { super(code); }
}

/** Runs a route body: plain values become JSON, HttpError becomes {"error": code}. */
export async function route(fn: () => Promise<unknown>): Promise<Response> {
  try {
    const out = await fn();
    return out instanceof Response ? out : Response.json(out);
  } catch (e) {
    if (e instanceof HttpError) return Response.json({ error: e.code }, { status: e.status });
    console.error(e);
    return Response.json({ error: "server" }, { status: 500 });
  }
}

export async function readBody<T>(req: Request, schema: z.ZodType<T>): Promise<T> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, "bad_input");
  return parsed.data;
}
