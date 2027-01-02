// The whole story in two browsers: a founder in Tamil (phone size) and a bank helper in English, from the first tap to day 5 "it worked".
// PROVIDERS=fake on 3100, TEAM_TOKEN in .env.local, live Supabase. Both people are deleted at the end.
// A verified bank helper who is free at that moment would be offered this test's request.
import { expect as baseExpect, test, type Page } from "@playwright/test";

process.loadEnvFile(".env.local");
const base = process.env.E2E_URL ?? "http://localhost:3100";
const expect = baseExpect.configure({ timeout: 20_000 });
const team = { "x-team-token": process.env.TEAM_TOKEN! };
const pages: Page[] = [];
test.afterEach(async () => { for (const p of pages.splice(0)) expect((await p.request.post(`${base}/api/delete-me`)).status()).toBe(200); });

const myId = async (p: Page) => (await (await p.request.get(`${base}/api/state`)).json()).me.id as string;

test("judge path: loss of Rs 5, consent, live chat, day 5, Rs 120 and a profit", async ({ browser, request }) => {
  test.setTimeout(150_000);
  const open = async (width: number, height: number) => {
    const page = await (await browser.newContext({ viewport: { width, height } })).newPage();
    pages.push(page);
    await page.goto(base);
    return page;
  };
  const teamPost = async (path: string, data: object) => (await request.post(`${base}/api/team/${path}`, { headers: team, data })).status();

  // The helper works in a bank. The team checks her, and she says she is free.
  const helper = await open(1280, 800);
  await helper.getByRole("button", { name: "English" }).click();
  await helper.getByRole("button", { name: "I can help others" }).click();
  await helper.getByLabel("Your name").fill("Test bank helper");
  await helper.getByRole("button", { name: "I work in a bank" }).click();
  await helper.getByLabel("Town or district").fill("Thanjavur");
  await helper.getByRole("button", { name: "Join" }).click();
  await expect(helper.getByText(/The team will call you to check/)).toBeVisible();
  expect(await teamPost("helper", { id: await myId(helper), verified: true })).toBe(200);
  await helper.reload();
  await helper.getByRole("button", { name: "I am free now, for 1 hour" }).click();
  await expect(helper.getByText(/You are free until/)).toBeVisible();

  // The founder asks for a loan, and her own numbers show the real cause.
  const her = await open(360, 780);
  await her.getByRole("button", { name: "தமிழ்" }).click();
  await her.getByRole("button", { name: "எனக்கு உதவி வேண்டும்" }).click();
  const sees = (text: string | RegExp) => expect(her.getByText(text).last()).toBeVisible();
  await sees(/^வணக்கம், நான் சாத்தி/);
  const write = async (text: string, next: string | RegExp) => {
    const box = her.getByLabel("உங்கள் பதிலை எழுதுங்கள்");
    if (!(await box.isVisible())) await her.getByRole("button", { name: "எழுதுங்கள்", exact: true }).click();
    await box.fill(text);
    await her.getByRole("button", { name: "அனுப்பு", exact: true }).click();
    await sees(next);
  };
  const tap = async (name: string, next: string | RegExp) => { await her.getByRole("button", { name, exact: true }).click(); await sees(next); };
  await write("ஊறுகாய் தொழிலுக்கு கடன் வேண்டும்", "சொன்னதற்கு நன்றி. உங்கள் தொழில் உணவு தானா?");
  await tap("ஆம்", "உங்கள் தொழில் எந்த ஊரில் அல்லது மாவட்டத்தில் உள்ளது?");
  await write("தஞ்சாவூர்", /உங்கள் கணக்கை சேர்ந்து பார்க்கலாம்/);
  await tap("தொடங்கலாம்", /ஜாடி கணக்கிலா/);
  await tap("ஜாடி கணக்கில்", "ஒரு ஜாடி என்ன விலைக்கு விற்கிறீர்கள்?");
  await write("90", /பொருட்களுக்கு எவ்வளவு ஆகிறது/);
  await write("70", /பேக்கிங்கிற்கு எவ்வளவு ஆகிறது/);
  await write("9", /மாதம் எவ்வளவு கட்டுகிறீர்கள்/);
  await write("2400", "மாதம் எத்தனை விற்கிறீர்கள்?");
  await write("150", /5 ரூபாய் நஷ்டம். கடன் வாங்கினால் இது அதிகமாகும்/);

  // Nobody is asked before her yes. Then the helper accepts, live.
  await tap("வங்கி ஆளிடம் பேசலாம்", /மூன்று பேர் வரை கேட்கலாமா/);
  expect((await (await helper.request.get(`${base}/api/state`)).json()).offers).toEqual([]);
  await tap("ஆம்", /பேரிடம் கேட்கிறேன்/);
  await helper.getByRole("button", { name: "Accept" }).click();
  await sees(/பாதுகாப்பு முதலில்/);
  await expect(helper.getByText(/Safety first/)).toBeVisible();

  // One note each way, translated.
  await write("கடன் கிடைக்குமா?", /கடன் கிடைக்குமா/);
  await expect(helper.getByText("[en] கடன் கிடைக்குமா?")).toBeVisible();
  await helper.getByRole("button", { name: "Type instead" }).click();
  await helper.getByLabel("Type your answer").fill("Raise the price first, then ask for the loan.");
  await helper.getByRole("button", { name: "Send", exact: true }).click();
  await sees("[ta] Raise the price first, then ask for the loan.");
  await tap("பேச்சை முடி", /5 நாளில் அது வேலை செய்ததா/);

  // The team skips 5 days. Her screen says it is a demo.
  const founderId = await myId(her);
  expect(await teamPost("day5", { founderId })).toBe(200);
  await sees(/ஐந்து நாட்களுக்கு முன்/);
  await sees("மாதிரி: 5 நாட்கள் தவிர்க்கப்பட்டன");
  await tap("வேலை செய்தது", "நல்ல செய்தி. இப்போது ஒரு ஜாடி என்ன விலைக்கு விற்கிறீர்கள்?");
  await write("120", /இப்போது மாதம் 3,750 ரூபாய் கிடைக்கும்/);
  expect(await her.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await her.screenshot({ path: "team/a/reports/phase-A4-day5-360.png", fullPage: true });

  const seen = await (await request.get(`${base}/api/team/state`, { headers: team })).json();
  expect(seen.founders.find((f: { id: string }) => f.id === founderId)).toMatchObject({ field: "food", step: "DONE", request: "closed", outcome: "worked", simulated: true });
  expect(await teamPost("day5", { founderId })).toBe(409); // nothing waits any more
});
