import { getState } from "@/server/feed";
import { route } from "@/server/http";
import { requirePerson } from "@/server/session";

export function GET(req: Request) {
  return route(async () => {
    const after = Number(new URL(req.url).searchParams.get("after") ?? 0);
    return getState(await requirePerson(), Number.isSafeInteger(after) && after > 0 ? after : 0);
  });
}
