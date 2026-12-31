import { z } from "zod";
import { readBody, route } from "@/server/http";
import { requirePerson } from "@/server/session";
import { takeTurn } from "@/server/talk";

const Body = z.object({ clientId: z.uuid(), text: z.string().trim().min(1).max(2000) });

export function POST(req: Request) {
  return route(async () => {
    const p = await requirePerson();
    return takeTurn(p, await readBody(req, Body));
  });
}
