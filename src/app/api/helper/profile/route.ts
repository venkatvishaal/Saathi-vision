import { z } from "zod";
import { Field, HelperKind, Problem } from "@/contracts";
import { db } from "@/server/db";
import { getState } from "@/server/feed";
import { HttpError, readBody, route } from "@/server/http";
import { readExperience } from "@/server/profile";
import { allow, requireHelper, requirePerson } from "@/server/session";
import { saveStory } from "@/server/story";
import { mask } from "@/server/understand";

const text = z.string().trim().min(20).max(5000); // a guard against abuse, far above what anyone writes
const Body = z.discriminatedUnion("do", [
  z.object({ do: z.literal("read"), text }),
  z.object({ do: z.literal("save"), text, workKind: HelperKind, sectors: z.array(Field).min(1).max(5), solved: z.array(Problem).min(1).max(5), share: z.boolean() }),
]);

/** A story is spoken aloud, so it keeps the whole sentences that fit in 600 characters. The team edits it before approving. */
function shortEnough(words: string): string {
  if (words.length <= 600) return words;
  const cut = words.slice(0, 600), end = Math.max(...[". ", "! ", "? ", ".\n", "\n"].map((x) => cut.lastIndexOf(x)));
  return (end >= 20 ? cut.slice(0, end + 1) : cut).trim();
}

/** "read": the AI proposes labels and nothing is saved. "save": what the helper confirmed, which the team must check (again). */
export function POST(req: Request) {
  return route(async () => {
    const p = await requireHelper();
    const b = await readBody(req, Body);
    const names = p.display_name ? [p.display_name] : [];
    if (b.do === "read") {
      if (!(await allow(p.id, "profile", 10, 3600))) throw new HttpError(429, "slow_down");
      return (await readExperience(b.text, p.lang, names)) ?? { kind: null, sectors: [], solved: [] };
    }
    // Nobody can add a claim after the phone check: a changed profile is unverified until the team looks again.
    const { error } = await db.from("people").update({ experience: mask(b.text, names), work_kind: b.workKind, sectors: b.sectors, solved: b.solved,
      verified: false, free_until: null }).eq("id", p.id);
    if (error) throw error;
    if (b.share) await saveStory(p, { kind: "story", field: b.sectors[0]!, problem: b.solved[0]!, stage: "running", text: shortEnough(b.text), useName: false });
    return getState(await requirePerson());
  });
}
