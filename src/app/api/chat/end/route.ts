import { z } from "zod";
import { endChat } from "@/server/chat";
import { readBody, route } from "@/server/http";
import { requirePerson } from "@/server/session";

const Body = z.object({ report: z.boolean() });

export function POST(req: Request) {
  return route(async () => {
    const p = await requirePerson();
    return endChat(p, (await readBody(req, Body)).report);
  });
}
