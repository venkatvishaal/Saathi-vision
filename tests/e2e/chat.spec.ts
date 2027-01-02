// Phase A3: a founder (Tamil, phone size) and a helper (English, desktop) in two browsers, PROVIDERS=fake, live Supabase.
// Run: npx playwright test tests/e2e/chat.spec.ts   (dev server on 3100, TEAM_TOKEN in .env.local)
// Test helpers work in "repair". A real helper who is free and has a similar approved story could still be offered these requests. Each test deletes its people at the end.
import { expect as baseExpect, test, type APIRequestContext, type Browser, type Page } from "@playwright/test";

process.loadEnvFile(".env.local");
const base = process.env.E2E_URL ?? "http://localhost:3100";
const expect = baseExpect.configure({ timeout: 20_000 });
const team = { "x-team-token": process.env.TEAM_TOKEN! };
const helpers: string[] = [], pages: Page[] = [];

async function person(browser: Browser, lang: "தமிழ்" | "English", size = { width: 1280, height: 800 }) {
  const page = await (await browser.newContext({ viewport: size })).newPage();
  pages.push(page);
  await page.goto(base);
  await page.getByRole("button", { name: lang }).click(); // signs in anonymously
  await expect(page.getByRole("button", { name: /I need help|எனக்கு உதவி வேண்டும்/ })).toBeVisible();
  return page;
}
const api = (r: APIRequestContext) => ({
  post: async (path: string, data: unknown) => r.post(`${base}${path}`, { data }),
  state: async () => (await r.get(`${base}/api/state`)).json(),
});
const verify = async (r: APIRequestContext, id: string, verified = true) =>
  expect((await r.post(`${base}/api/team/helper`, { headers: team, data: { id, verified } })).status()).toBe(200);

/** A founder by API alone: "business is slow", repair, Madurai, numbers skipped, no story, talk to someone, yes. */
async function founderAsks(r: APIRequestContext) {
  const a = api(r), id = () => crypto.randomUUID();
  await a.post("/api/join", { role: "founder", lang: "en" });
  for (const [route, body] of [["say", { text: "business is slow" }], ["choose", { choice: "repair" }], ["say", { text: "Madurai" }],
    ["choose", { choice: "skip" }], ["choose", { choice: "person" }], ["choose", { choice: "yes" }]] as const)
    expect((await a.post(`/api/${route}`, { clientId: id(), ...body })).status()).toBe(200);
  return a.state();
}
async function apiHelper(browser: Browser, name: string) {
  const page = await person(browser, "English"), a = api(page.request);
  await a.post("/api/join", { role: "helper", lang: "en", displayName: name, workKind: "founder", field: "repair",
    district: "Coimbatore", state: "Tamil Nadu", years: 4 });
  const me = (await a.state()).me.id as string;
  helpers.push(me);
  await verify(page.request, me);
  expect((await a.post("/api/helper/free", { minutes: 60 })).status()).toBe(200);
  return { page, a, me };
}
test.afterEach(async ({ request }) => {
  for (const id of helpers.splice(0)) await verify(request, id, false); // first, so none is matched if a delete fails
  for (const page of pages.splice(0)) expect((await page.request.post(`${base}/api/delete-me`)).status()).toBe(200);
});

test("Tamil founder and English helper: sign-up, offer, accept, three notes each way, end, story draft", async ({ browser }) => {
  test.setTimeout(180_000);
  // Helper signs up in English at desktop size.
  const helper = await person(browser, "English");
  const started = Date.now();
  await helper.getByRole("button", { name: "I can help others" }).click();
  await helper.getByLabel("Your name").fill("Test helper Kavitha");
  await helper.getByRole("button", { name: "I run a business" }).click();
  await helper.getByLabel("Your work").selectOption("repair");
  await helper.getByLabel("Town or district").fill("Coimbatore");
  await helper.getByLabel("Years in this work").fill("6");
  await helper.getByRole("button", { name: "Join" }).click();
  await expect(helper.getByText(/The team will call you to check/)).toBeVisible();
  console.log(`helper sign-up took ${Date.now() - started} ms`);
  expect(Date.now() - started).toBeLessThan(60_000);
  const helperId = (await api(helper.request).state()).me.id as string;
  helpers.push(helperId);
  // She tells what she solved, the AI proposes labels, she adds one and saves.
  await helper.getByLabel("Which problem did you solve, in what business, and how?").fill("In my tailoring shop I raised the price and my buyers stayed.");
  await helper.getByRole("button", { name: "Next", exact: true }).click();
  await expect(helper.getByRole("checkbox", { name: "Tailoring" })).toBeChecked();
  await expect(helper.getByRole("checkbox", { name: "pricing" })).toBeChecked();
  await helper.getByRole("checkbox", { name: "Repair" }).check();
  await helper.getByRole("button", { name: "Save" }).click();
  await expect(helper.getByText("Saved. The team will check it with you.")).toBeVisible();
  expect((await api(helper.request).state()).profile).toMatchObject({ workKind: "founder", solved: ["pricing", "customers"] });
  await verify(helper.request, helperId);
  await helper.reload();
  await helper.getByRole("button", { name: "I am free now, for 1 hour" }).click();
  await expect(helper.getByText(/You are free until/)).toBeVisible();

  // Founder in Tamil on a phone-sized screen, typing.
  const founder = await person(browser, "தமிழ்", { width: 360, height: 780 });
  await founder.getByRole("button", { name: "எனக்கு உதவி வேண்டும்" }).click();
  const write = async (text: string) => {
    if (!(await founder.getByLabel("உங்கள் பதிலை எழுதுங்கள்").isVisible())) await founder.getByRole("button", { name: "எழுதுங்கள்" }).click();
    await founder.getByLabel("உங்கள் பதிலை எழுதுங்கள்").fill(text);
    await founder.getByRole("button", { name: "அனுப்பு" }).click();
  };
  // Wait for each question: the type box is not locked while a reply is pending (known from A2).
  await write("தொழில் மெதுவாக உள்ளது");
  await expect(founder.getByText(/நீங்கள் என்ன தொழில் செய்கிறீர்கள்/)).toBeVisible();
  await founder.getByRole("button", { name: "பழுது பார்த்தல்" }).click();
  await expect(founder.getByText("உங்கள் தொழில் எந்த ஊரில் அல்லது மாவட்டத்தில் உள்ளது?")).toBeVisible();
  await write("மதுரை");
  await founder.getByRole("button", { name: "தவிர்" }).click();
  await founder.getByRole("button", { name: "ஒருவரிடம் பேசலாம்" }).click();
  await founder.getByRole("button", { name: "ஆம்", exact: true }).click();
  await expect(founder.getByText(/பேரிடம் கேட்கிறேன்/)).toBeVisible();

  // The helper sees the request live and accepts.
  const offer = helper.getByText("A founder in Repair, from மதுரை, needs help with growing the business.").last();
  await expect(offer).toBeVisible();
  await helper.getByRole("button", { name: "Accept" }).click();
  await expect(helper.getByText(/Safety first/)).toBeVisible();
  await expect(founder.getByText(/பாதுகாப்பு முதலில்/)).toBeVisible();
  await expect(founder.getByText(/உதவியாளருடன் பேசுகிறீர்கள்/)).toBeVisible();

  // Three notes each way. The founder's number is masked in both feeds.
  const fromHer = ["என் நம்பர் 98765 43210", "விலை எவ்வளவு வைக்கலாம்?", "நன்றி"];
  const fromHelper = ["Hello, I fix pumps in Coimbatore.", "Add up parts and travel first.", "Then add a fair wage for your time."];
  const helperWrite = async (text: string) => {
    if (!(await helper.getByLabel("Type your answer").isVisible())) await helper.getByRole("button", { name: "Type instead" }).click();
    await helper.getByLabel("Type your answer").fill(text);
    await helper.getByRole("button", { name: "Send" }).click();
  };
  for (let i = 0; i < 3; i++) {
    let sent = Date.now();
    await write(fromHer[i]!);
    const shown = `[en] ${fromHer[i]!.replace("98765 43210", "[number]")}`;
    await expect(helper.getByText(shown)).toBeVisible();
    console.log(`founder note ${i + 1} reached the helper in ${Date.now() - sent} ms`);
    sent = Date.now();
    await helperWrite(fromHelper[i]!);
    await expect(founder.getByText(`[ta] ${fromHelper[i]}`)).toBeVisible();
    console.log(`helper note ${i + 1} reached the founder in ${Date.now() - sent} ms`);
  }
  await expect(founder.getByText(/98765/)).toHaveCount(0);
  await expect(helper.getByText(/98765/)).toHaveCount(0);
  expect(await founder.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await founder.screenshot({ path: "team/a/reports/phase-A3-chat-360.png", fullPage: true });
  await helper.screenshot({ path: "team/a/reports/phase-A3-chat-1280.png", fullPage: true });

  // The helper ends it: thanks and a draft of her own words; the founder goes on to try it.
  await helper.getByRole("button", { name: "End chat" }).click();
  await expect(helper.getByText("Thank you for helping her today.")).toBeVisible();
  const draft = helper.getByLabel("What you did, in your own words");
  await expect(draft).toHaveValue(fromHelper.join(" "));
  await expect(founder.getByText(/5 நாளில்/).last()).toBeVisible();
  await helper.getByLabel("The problem").selectOption("pricing");
  await helper.getByRole("button", { name: "Share", exact: true }).click();
  await expect(helper.getByText("Thank you. The team will read it before anyone hears it.")).toBeVisible();
});

test("two helpers accept at once: one 200, one 409; a helper in a chat is not offered the next request", async ({ browser }) => {
  test.setTimeout(120_000);
  const h1 = await apiHelper(browser, "Test helper one"), h2 = await apiHelper(browser, "Test helper two");
  const f1 = await person(browser, "English");
  const asked = await founderAsks(f1.request);
  expect(asked.step).toBe("ASKING");
  const requestId = asked.request.id as string;
  const [r1, r2] = await Promise.all([h1.a.post("/api/helper/answer", { requestId, accept: true }),
    h2.a.post("/api/helper/answer", { requestId, accept: true })]);
  const codes = [r1.status(), r2.status()];
  console.log(`two accepts at once: ${codes.join(", ")}`);
  expect(codes.sort()).toEqual([200, 409]);
  const winner = r1.status() === 200 ? h1 : h2, loser = winner === h1 ? h2 : h1;

  const f2 = await person(browser, "English");
  expect((await founderAsks(f2.request)).step).toBe("ASKING");
  expect((await winner.a.state()).offers).toEqual([]); // in a chat: left out by the query
  expect((await loser.a.state()).offers).toHaveLength(1);
});

test("nobody accepts: the founder hears so within about 3 and a half minutes", async ({ browser }) => {
  test.setTimeout(300_000);
  await apiHelper(browser, "Test helper silent");
  const f = await person(browser, "English");
  const asked = await founderAsks(f.request);
  expect(asked.step).toBe("ASKING");
  const started = Date.now();
  let s = asked;
  while (s.step === "ASKING" && Date.now() - started < 240_000) { await f.waitForTimeout(5_000); s = await api(f.request).state(); }
  const seconds = Math.round((Date.now() - started) / 1000);
  console.log(`nobody_free arrived after ${seconds} s`);
  expect(s.step).toBe("NOBODY_FREE");
  expect(s.messages.at(-1).text).toBe("Nobody is free right now. You can ask again later, or hear another founder's story.");
  expect(seconds).toBeLessThanOrEqual(210);
});
