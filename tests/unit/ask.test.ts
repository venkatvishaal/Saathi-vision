import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test } from "vitest";
import { GET as state } from "@/app/api/state/route";
import { addHelper as add, tap, toPersonYes as reach } from "./flow";

const her = "11111111-1111-4111-8111-111111111111";
const h1 = "aaaaaaaa-0000-4000-8000-000000000001", h2 = "aaaaaaaa-0000-4000-8000-000000000002";
const addHelper = (hid: string, more: Record<string, unknown> = {}) => add(hid, { years: 3, ...more });
const toPersonYes = () => reach(her);
beforeEach(() => { reset(); signIn(her); });

test("her yes writes the request, then her consent, then the offers, and each helper hears of it", async () => {
  addHelper(h1); addHelper(h2, { field: "retail" });
  await toPersonYes();
  fake.db.log.length = 0;
  const s = await tap("yes");
  expect(s.step).toBe("ASKING");
  expect(s.messages.at(-1).text).toBe("I am asking 2 people now. I will tell you as soon as one says yes. It takes up to 3 minutes.");
  expect(s.request).toMatchObject({ status: "asking", asked: 2 });

  const order = fake.db.log.filter((w) => /requests|consents|offers/.test(w));
  expect(order).toEqual(["insert:requests", "insert:consents", "insert:offers"]);
  const request = fake.db.tables.requests![0]!;
  expect(request).toMatchObject({ founder_id: her, kind: "advice", field: "food" });
  expect(fake.db.tables.consents!.at(-1)).toMatchObject({ person_id: her, purpose: "connect", ref_id: request.id, granted: true });
  expect(fake.db.tables.offers!.map((o) => [o.helper_id, o.why])).toEqual([[h1, ["same_field"]], [h2, ["related_field"]]]);
  expect(fake.db.tables.people!.find((p) => p.id === h1)!.asked_count).toBe(1);

  for (const h of [h1, h2]) {
    const sent = fake.db.tables.messages!.filter((m) => m.feed_id === h);
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ kind: "request", text_key: "offer_new", data: { requestId: request.id } });
  }

  signIn(h1); // the helper's screen shows the offer in her words, with the reason, and no name
  const seen = await (await state(new Request("http://test/api/state"))).json();
  expect(seen.offers).toEqual([{ requestId: request.id, field: "food", district: "Madurai", why: ["same_field"], expiresAt: request.expires_at,
    summary: "A founder in Food, from Madurai, needs help with finding customers. “I make pickles and they do not sell”" }]);
});

test("nobody free: she hears so at once, and no request is written", async () => {
  addHelper(h1, { verified: false }); addHelper(h2, { free_until: null });
  await toPersonYes();
  let s = await tap("yes");
  expect([s.step, s.messages.at(-1).text]).toEqual(["NOBODY_FREE", "Nobody is free right now. You can ask again later, or hear another founder's story."]);
  expect(fake.db.tables.requests ?? []).toHaveLength(0);
  expect(s.choices.map((c: { id: string }) => c.id)).toEqual(["again", "story"]);

  addHelper("aaaaaaaa-0000-4000-8000-000000000003"); // someone becomes free
  s = await tap("again");
  expect(s.step).toBe("ASKING");
  expect(fake.db.tables.requests).toHaveLength(1);
});

test("asking again goes to new people first, then to the same ones", async () => {
  addHelper(h1, { stories: [{ problem: "customers", approved: true }] }); addHelper(h2);
  await toPersonYes();
  const asked = async (choice: string) => {
    fake.db.tables.offers = [];
    await tap(choice);
    Object.assign(fake.db.tables.requests!.at(-1)!, { status: "expired" }); // what expire_requests does after 3 minutes
    Object.assign(fake.db.tables.conversations!.find((c) => c.person_id === her)!, { step: "NOBODY_FREE" });
    return fake.db.tables.offers!.map((o) => o.helper_id);
  };
  expect(await asked("yes")).toEqual([h1]); // solved it in her own work
  expect(await asked("again")).toEqual([h2]); // nobody else did, so a founder in her work
  expect(await asked("again")).toEqual([h1]);
});

test("a sixth request in a day is refused kindly", async () => {
  addHelper(h1);
  await toPersonYes();
  fake.db.rpc.allow_action = (a) => a.p_action !== "request";
  const s = await tap("yes");
  expect([s.step, s.messages.at(-1).text]).toEqual(["NOBODY_FREE", "You have asked 5 times today. Please try again tomorrow."]);
  fake.db.rpc.allow_action = () => true;
});
