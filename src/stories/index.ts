// Written by A for phase A2, to docs/API.md section 6. Owner C to review and take over.
import type { PickStory, Story, StoryHit } from "@/contracts";

const best = (list: Story[]) =>
  [...list].sort((a, b) => b.workedCount - a.workedCount || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))[0];

/** Same problem and field, then same problem elsewhere, then a lesson from her field. Skipped ids never return. */
export const pickStory: PickStory = (stories, want) => {
  const open = stories.filter((s) => !want.skipIds.includes(s.id));
  const tiers: [StoryHit["reason"], (s: Story) => boolean][] = [
    ["same_field", (s) => s.kind === "story" && s.problem === want.problem && s.field === want.field],
    ["other_field", (s) => s.kind === "story" && s.problem === want.problem && s.field !== want.field],
    ["lesson", (s) => s.kind === "lesson" && s.field === want.field],
  ];
  for (const [reason, fits] of tiers) {
    const story = best(open.filter(fits));
    if (story) return { story, reason };
  }
  return null;
};
