import { fake, reset } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { findHelpers, rankHelpers, type Candidate, type Want } from "@/server/match";

const helper = (id: string, more: Partial<Candidate> = {}): Candidate => ({ id, lang: "en", work_kind: "founder", field: "food",
  district: "Salem", state: "Tamil Nadu", country: "India", years: 0, asked_count: 0, helped_count: 0, stories: [], ...more });
const want = (more: Partial<Want> = {}): Want => ({ kind: "advice", field: "food", problem: "pricing", isLocal: false,
  district: "Madurai", state: null, country: "India", ...more });
const ids = (list: { id: string }[]) => list.map((h) => h.id);

test("a local question puts her district first, even over a better score", () => {
  const far = helper("a", { years: 10, stories: [{ problem: "pricing", approved: true }] });
  const near = helper("b", { field: "farming", district: " madurai " });
  expect(ids(rankHelpers([far, near], want({ isLocal: true })))).toEqual(["b", "a"]);
  expect(rankHelpers([near], want({ isLocal: true }))[0]!.why).toEqual(["related_field", "near"]);
});

test("a know-how question takes the best score from anywhere", () => {
  const near = helper("a", { district: "Madurai" }); // 40 + 0 + 5 = 45
  const solved = helper("b", { stories: [{ problem: "pricing", approved: true }], years: 12 }); // 40 + 25 + 10 + 5 = 80
  const unapproved = helper("c", { stories: [{ problem: "pricing", approved: false }], years: 12 }); // 40 + 10 + 5 = 55
  const reliable = helper("d", { asked_count: 4, helped_count: 4 }); // 40 + 10 = 50
  const list = rankHelpers([near, solved, unapproved, reliable], want());
  expect(ids(list)).toEqual(["b", "c", "d"]);
  expect(list[0]!.why).toEqual(["same_field", "solved", "experienced"]);
  expect(JSON.stringify(list)).not.toMatch(/points|\b80\b/); // reasons only, never points
});

test("ties go to the lower id, so the answer is always the same", () => {
  expect(ids(rankHelpers([helper("z"), helper("m"), helper("q"), helper("a")], want()))).toEqual(["a", "m", "q"]);
});

const soon = new Date(Date.now() + 3_600_000).toISOString(), gone = new Date(Date.now() - 60_000).toISOString();
const person = (id: string, more: Record<string, unknown>) =>
  ({ id, role: "helper", lang: "en", work_kind: "founder", field: "food", verified: true, free_until: soon, years: 0, asked_count: 0, helped_count: 0, ...more });
beforeEach(reset);

test("only verified helpers who are free now, in the same or a related field", async () => {
  fake.db.tables.people = [person("ok", {}), person("related", { field: "retail" }), person("unverified", { verified: false }),
    person("busy-later", { free_until: gone }), person("never-free", { free_until: null }), person("other-field", { field: "repair" }),
    person("a-founder", { role: "founder" }), person("banker", { work_kind: "banker" })];
  expect(ids(await findHelpers("advice", "food")).sort()).toEqual(["ok", "related"]);
});

test("money needs a banker, from any field", async () => {
  fake.db.tables.people = [person("founder", {}), person("banker", { work_kind: "banker", field: "repair" }),
    person("banker-unverified", { work_kind: "banker", verified: false })];
  expect(ids(await findHelpers("money", "food"))).toEqual(["banker"]);
});
