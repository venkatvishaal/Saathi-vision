import { post, fake, reset, signIn } from "./setup";
import { beforeEach, expect, test, vi } from "vitest";
import { POST as answer } from "@/app/api/helper/answer/route";
import { POST as end } from "@/app/api/chat/end/route";
import { POST as share } from "@/app/api/share/route";
import { POST as voice } from "@/app/api/voice/route";
import { GET as audio } from "@/app/api/audio/[messageId]/route";
import { GET as state } from "@/app/api/state/route";
import { findHelpers } from "@/server/match";
import { toText, toVoice, translate } from "@/server/providers/speech";
import { addHelper, fakeAcceptOffer, id, tap, toPersonYes, typed } from "./flow";

// Spies on the real (fake-mode) speech calls, to prove a same-language chat spends nothing.
vi.mock("@/server/providers/speech", async (real) => {
  const m = await real<typeof import("@/server/providers/speech")>();
  return { ...m, toText: vi.fn(m.toText), toVoice: vi.fn(m.toVoice), translate: vi.fn(m.translate) };
});

const her = "11111111-1111-4111-8111-111111111111";
const h1 = "aaaaaaaa-0000-4000-8000-000000000001", h2 = "aaaaaaaa-0000-4000-8000-000000000002";
type Msg = Record<string, unknown>;
const feed = (who: string) => fake.db.tables.messages!.filter((m) => m.feed_id === who);
const keys = (who: string) => feed(who).map((m) => m.text_key);
const read = async (who: string) => { signIn(who); return (await state(new Request("http://test/api/state"))).json(); };
const accept = (requestId: unknown, yes = true) => answer(post({ requestId, accept: yes }));
const say = async (who: string, text: string, clientId = id()) => { signIn(who); return typed(text, clientId); };
const sendVoice = (who: string, words: string) => {
  signIn(who);
  const form = new FormData();
  form.append("clientId", id());
  form.append("audio", new Blob([words], { type: "audio/webm" }), "clip");
  return voice(new Request("http://test/api/voice", { method: "POST", body: form }));
};

/** A founder asks, two helpers are offered, and the first accepts. */
async function connect(founderLang: "en" | "ta", helperLang: "en" | "ta") {
  addHelper(h1, { lang: helperLang }); addHelper(h2, { lang: helperLang });
  await toPersonYes(her, founderLang);
  await tap(founderLang === "en" ? "yes" : "yes");
  const requestId = fake.db.tables.requests![0]!.id;
  signIn(h1);
  const res = await accept(requestId);
  expect(res.status).toBe(200);
  return requestId;
}
beforeEach(() => { reset(); fakeAcceptOffer(); vi.clearAllMocks(); });

test("two helpers accept: one gets the chat, the other is told kindly; the safety line comes first", async () => {
  const requestId = await connect("en", "en");
  signIn(h2);
  const late = await accept(requestId);
  expect([late.status, await late.json()]).toEqual([409, { error: "too_late" }]);
  expect(keys(h2).at(-1)).toBe("offer_taken");

  const founder = await read(her), helper = await read(h1);
  expect([founder.step, helper.step]).toEqual(["CHAT", "CHAT"]);
  expect(keys(her).slice(-2)).toEqual(["chat_safety", "chat_with_helper"]);
  expect(keys(h1).slice(-2)).toEqual(["chat_safety", "chat_with_founder"]);
  expect(founder.messages.at(-1).text).toBe("You are talking to a helper in Food, from Salem. Speak in your own language. Saathi translates.");
  expect(founder.chat).toMatchObject({ otherField: "food", otherDistrict: "Salem", sameLanguage: true });
  expect((await read(h2)).offers).toEqual([]);
});

test("same language: words and recordings pass on, long digits are masked, and no speech credit is spent", async () => {
  await connect("en", "en");
  await say(her, "Call me on 98765 43210 after six");
  const mine = feed(her).at(-1)!, theirs = feed(h1).at(-1)!;
  expect([mine.who, mine.body]).toEqual(["me", "Call me on [number] after six"]);
  expect([theirs.who, theirs.body, theirs.client_id, theirs.chat_id]).toEqual(["other", "Call me on [number] after six", mine.client_id, mine.chat_id]);

  const clientId = id();
  await say(h1, "Add up your gas and oil first", clientId);
  await say(h1, "Add up your gas and oil first", clientId); // a retry makes no copy
  expect(feed(her).filter((m) => m.who === "other")).toHaveLength(1);

  expect((await sendVoice(her, "spoken words")).status).toBe(200);
  const clip = feed(h1).at(-1)!;
  expect([clip.who, clip.voice_path, clip.body]).toEqual(["other", `${her}/${feed(her).at(-1)!.client_id}.webm`, ""]);
  expect((await read(h1)).messages.at(-1).hasVoice).toBe(true);
  expect([vi.mocked(toText).mock.calls.length, vi.mocked(translate).mock.calls.length, vi.mocked(toVoice).mock.calls.length]).toEqual([0, 0, 0]);
});

test("different languages: text is translated, the original kept, and the voice made when it is played", async () => {
  await connect("ta", "en");
  await say(her, "விலை எவ்வளவு வைக்கலாம்? என் நம்பர் 9876543210");
  const theirs = feed(h1).at(-1)!;
  expect([theirs.body, theirs.body_original, theirs.voice_path]).toEqual(["[en] விலை எவ்வளவு வைக்கலாம்? என் நம்பர் [number]",
    "விலை எவ்வளவு வைக்கலாம்? என் நம்பர் [number]", null]);
  const seen = (await read(h1)).messages.at(-1);
  expect([seen.text, seen.original, seen.hasVoice]).toEqual([theirs.body, theirs.body_original, true]);

  const played = await audio(new Request("http://test"), { params: Promise.resolve({ messageId: String(theirs.id) }) });
  expect(played.status).toBe(302);
  expect(vi.mocked(toVoice).mock.calls).toEqual([["[en] விலை எவ்வளவு வைக்கலாம்? என் நம்பர் [number]", "en"]]);
  expect([...fake.db.files.keys()]).toContain(`voice/${h1}/note-${theirs.id}.wav`);

  expect((await sendVoice(h1, "Try 120 a jar")).status).toBe(200);
  expect(vi.mocked(toText).mock.calls).toHaveLength(1);
  expect(feed(her).at(-1)!.body).toBe("[ta] Try 120 a jar");

  vi.mocked(translate).mockResolvedValueOnce(null); // both translators down: the original, marked
  await say(h1, "Talk to your buyers");
  const marked = (await read(her)).messages.at(-1);
  expect([marked.text, marked.data.untranslated, marked.hasVoice]).toEqual(["Talk to your buyers", true, false]);
});

test("a report ends the chat and takes the helper out of matching", async () => {
  await connect("en", "en");
  signIn(her);
  const s = await (await end(post({ report: true }))).json();
  expect(s.step).toBe("TRYING");
  expect(keys(her).slice(-2)).toEqual(["chat_reported", "trying"]);
  expect(fake.db.tables.chats![0]).toMatchObject({ reported: true });
  expect(fake.db.tables.chats![0]!.ended_at).not.toBeNull();
  const helper = fake.db.tables.people!.find((p) => p.id === h1)!;
  expect([helper.verified, helper.helped_count]).toEqual([false, 0]);
  expect((await findHelpers("advice", "food")).map((h) => h.id)).toEqual([h2]);
  expect(keys(h1).at(-1)).toBe("chat_ended"); // no thanks and no story offer after a report
  signIn(h1);
  expect((await end(post({ report: false }))).status).toBe(409);
});

test("after the chat: the helper is thanked and offered a draft of her own words only, saved unapproved on her yes", async () => {
  await connect("en", "en");
  await say(her, "My pickle jars are not selling at all");
  await say(h1, "I raised my price and told my buyers why");
  await say(her, "Did they stay with you");
  await say(h1, "Most of them stayed");
  signIn(h1);
  expect((await end(post({ report: false }))).status).toBe(200);

  const founder = await read(her);
  expect(founder.step).toBe("TRYING");
  expect(fake.db.tables.conversations!.find((c) => c.person_id === her)!.data).toMatchObject({ helper_id: h1, chat_id: null });
  const helper = await read(h1);
  expect([helper.step, helper.me.helpedCount]).toEqual(["H_READY", 1]);
  const offer = helper.messages.at(-1) as Msg & { data: Msg };
  expect(helper.messages.at(-2).text).toBe("Thank you for helping her today.");
  expect(offer.data).toEqual({ draft: "I raised my price and told my buyers why Most of them stayed", field: "food", problem: "customers" });
  expect(String(offer.data.draft)).not.toMatch(/pickle|selling|Did they/);
  expect(fake.db.tables.stories ?? []).toHaveLength(0); // nothing is kept as a story until she says yes

  const res = await share(post({ kind: "story", field: "food", problem: "customers", stage: "running", text: offer.data.draft, useName: false }));
  const { storyId } = await res.json();
  expect(fake.db.tables.stories![0]).toMatchObject({ id: storyId, helper_id: h1, approved: false, teller_name: null,
    text_en: offer.data.draft, text_ta: `[ta] ${offer.data.draft}` });
  expect(fake.db.tables.consents!.at(-1)).toMatchObject({ person_id: h1, purpose: "share_story", ref_id: storyId, granted: true });
});
