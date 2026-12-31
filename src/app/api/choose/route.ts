import { z } from "zod";
import { readBody, route } from "@/server/http";
import { requirePerson } from "@/server/session";
import { takeTurn } from "@/server/talk";

const Body = z.object({ clientId: z.uuid(), choice: z.string().min(1).max(40) });

export function POST(req: Request) {
  return route(async () => {
    const p = await requirePerson();
    return takeTurn(p, await readBody(req, Body));
  });
}
