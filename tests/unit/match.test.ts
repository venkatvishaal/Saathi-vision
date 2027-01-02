import { fake, reset } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { findHelpers, rankHelpers, type Candidate, type Want } from "@/server/match";

const helper = (id: string, more: Partial<Candidate> = {}): Candidate => ({ id, lang: "en", work_kind: "founder", field: "food",
  district: "Salem", state: "Tamil Nadu", country: "India", years: 0, asked_count: 0, helped_count: 0, stories: [], ...more });
const want = (more: Partial<Want> = {}): Want => ({ kind: "advice", field: "food", problem: "pricing", isLocal: false,
  district: "Madurai", state: null, country: "India", ...more });
const ids = (list: { id: string }[]) => list.map((h) => h.id);

const told = (problem: string, approved = true) => [{ problem, approved }];

test("the right person: her own work and this very problem solved, so nobody else is asked", () => {
  const right = helper("z", { stories: told("pricing") });
  const others = [helper("a", { years: 30 }), helper("b", { field: "repair", years: 30, stories: told("pricing") }),
    helper("c", { years: 30, stories: told("pricing", false) })]; // an unapproved story is no proof
  const list = rankHelpers([...others, right], want());
  expect(list.map((h) => [h.id, h.why])).toEqual([["z", ["same_field", "solved"]]]);
  expect(JSON.stringify(list)).not.toMatch(/points/); // reasons only, never points
});

test("nobody right is free: stories from any work come first, then founders in the same or related work", () => {
  const list = [helper("same-work", { years: 2 }), helper("solved-elsewhere", { field: "repair", stories: told("pricing") }),
    helper("similar-elsewhere", { field: "digital", stories: told("competition") }), helper("related", { field: "retail" }),
    helper("stranger", { field: "digital", years: 40, stories: told("staff") }), helper("banker", { work_kind: "banker" }),
    helper("other-job", { work_kind: "other" })];
  const ranked = rankHelpers(list, want(), 10);
  expect(ranked.map((h) => [h.id, h.why])).toEqual([["solved-elsewhere", ["solved"]], ["same-work", ["same_field"]],
    ["similar-elsewhere", ["similar"]], ["related", ["related_field"]]]);
  expect(rankHelpers(list, want())).toHaveLength(3);
  expect(rankHelpers([helper("x", { field: "digital" })], want())).toEqual([]); // nothing in common: not asked
});

test("a real money need goes to a bank person, else to people whose story is about money", () => {
  const banker = helper("bank", { work_kind: "banker", field: "repair" }), plain = helper("plain"), lent = helper("lent", { field: "digital", stories: told("money") });
  const money = want({ kind: "money", problem: "money" });
  expect(ids(rankHelpers([plain, lent, banker], money))).toEqual(["bank"]);
  expect(ids(rankHelpers([plain, lent], money))).toEqual(["lent"]);
});

test("a checked profile counts like a story, from any country, and every line of work counts", () => {
  const abroad = helper("abroad", { country: "UAE", field: "digital", sectors: ["food", "digital"], solved: ["pricing"] });
  expect(rankHelpers([helper("near", { years: 30 }), abroad], want()).map((h) => [h.id, h.why])).toEqual([["abroad", ["same_field", "solved"]]]);
});

test("a profession that covers the problem is asked, and finance people also answer money questions", () => {
  const seller = helper("seller", { work_kind: "marketing", field: null }), books = helper("books", { work_kind: "finance", field: null }),
    partner = helper("partner", { work_kind: "cofounder" }), plain = helper("plain", { work_kind: "other" });
  const all = [seller, books, partner, plain];
  expect(rankHelpers(all, want({ problem: "customers" })).map((h) => [h.id, h.why])).toEqual([["partner", ["same_field"]], ["seller", ["profession"]]]);
  expect(ids(rankHelpers(all, want()))).toEqual(["partner", "books"]);
  expect(ids(rankHelpers(all, want({ kind: "money", problem: "money" })))).toEqual(["books"]);
});

test("a technology problem reaches someone who solved one, in software or close to it", () => {
  const coder = helper("coder", { field: "technology", solved: ["technology"] }), pays = helper("pays", { field: "finance", solved: ["technology"] });
  const tech = want({ field: "technology", problem: "technology" });
  expect(rankHelpers([helper("food"), pays, coder], tech).map((h) => [h.id, h.why])).toEqual([["coder", ["same_field", "solved"]]]);
  expect(rankHelpers([helper("food"), pays], tech).map((h) => [h.id, h.why])).toEqual([["pays", ["related_field", "solved"]]]);
});

test("a local question puts her district first inside the group", () => {
  const far = helper("a", { years: 10 }), near = helper("b", { field: "farming", district: " madurai " });
  expect(ids(rankHelpers([far, near], want({ isLocal: true })))).toEqual(["b", "a"]);
  expect(rankHelpers([near], want({ isLocal: true }))[0]!.why).toEqual(["related_field", "near"]);
  expect(ids(rankHelpers([near, far], want()))).toEqual(["a", "b"]);
});

test("ties go to the lower id, so the answer is always the same", () => {
  expect(ids(rankHelpers([helper("z"), helper("m"), helper("q"), helper("a")], want()))).toEqual(["a", "m", "q"]);
});

const soon = new Date(Date.now() + 3_600_000).toISOString(), gone = new Date(Date.now() - 60_000).toISOString();
const person = (id: string, more: Record<string, unknown>) =>
  ({ id, role: "helper", lang: "en", work_kind: "founder", field: "food", verified: true, free_until: soon, years: 0, asked_count: 0, helped_count: 0, ...more });
beforeEach(reset);

test("only verified helpers who are free now", async () => {
  fake.db.tables.people = [person("ok", {}), person("any-field", { field: "repair" }), person("unverified", { verified: false }),
    person("busy-later", { free_until: gone }), person("never-free", { free_until: null }), person("a-founder", { role: "founder" })];
  expect(ids(await findHelpers()).sort()).toEqual(["any-field", "ok"]);
});
