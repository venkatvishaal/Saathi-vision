// Founder screen in a real browser against a dev server started with PROVIDERS=fake.
// Run: npx playwright test tests/e2e   (E2E_URL defaults to http://localhost:3100)
// Each run signs in new anonymous users on the Supabase project in .env.local.
import { expect as baseExpect, test, type Page } from "@playwright/test";

const base = process.env.E2E_URL ?? "http://localhost:3100";
test.setTimeout(90_000);
const expect = baseExpect.configure({ timeout: 20_000 }); // the dev server compiles each route on first use
test.use({
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  permissions: ["microphone"],
});

test.afterEach(async ({ page }) => { expect((await page.request.post(`${base}/api/delete-me`)).status()).toBe(200); }); // no test people left

const noSidewaysScroll = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);

for (const size of [{ width: 360, height: 780 }, { width: 1280, height: 800 }]) {
  test(`Tamil by voice at ${size.width} px: problem, field, place, then reopen`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(base);
    await page.getByRole("button", { name: "தமிழ்" }).click();
    await page.getByRole("button", { name: "எனக்கு உதவி வேண்டும்" }).click();
    await expect(page.getByText(/^வணக்கம், நான் சாத்தி/)).toBeVisible();

    await page.getByRole("button", { name: "பேசுங்கள்" }).click();
    await expect(page.getByRole("button", { name: /கேட்கிறேன்/ })).toBeVisible();
    await page.waitForTimeout(1500);
    const sent = Date.now();
    await page.getByRole("button", { name: /கேட்கிறேன்/ }).click();
    await expect(page.getByText("(fake) I make pickles and they do not sell")).toBeVisible();
    await expect(page.getByText("சொன்னதற்கு நன்றி. உங்கள் தொழில் உணவு தானா?")).toBeVisible();
    console.log(`reply text shown ${Date.now() - sent} ms after the recording stopped (fake providers)`);

    await page.getByRole("button", { name: "ஆம்", exact: true }).click();
    await expect(page.getByText("உங்கள் தொழில் எந்த ஊரில் அல்லது மாவட்டத்தில் உள்ளது?")).toBeVisible();
    await page.getByRole("button", { name: "எழுதுங்கள்" }).click();
    await page.getByLabel("உங்கள் பதிலை எழுதுங்கள்").fill("மதுரை");
    await page.getByRole("button", { name: "அனுப்பு" }).click();
    await expect(page.getByText(/^நன்றி. அடுத்து/)).toBeVisible();
    expect(await noSidewaysScroll(page)).toBe(true);

    await page.reload();
    await expect(page.getByText("› மதுரை")).toBeVisible();
    await expect(page.getByText("(fake) I make pickles and they do not sell")).toBeVisible();
  });
}

test("what she taps on the opening starts the conversation, whatever her work is", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await page.goto(base);
  await page.getByRole("button", { name: "pricing" }).click(); // kept when she then picks a language
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "staff" }).click();
  await page.getByRole("button", { name: "quality" }).click();
  await page.getByRole("button", { name: "quality" }).click(); // a second tap takes it back
  await expect(page.getByText("We will start with: pricing, staff.")).toBeVisible();
  await page.getByRole("button", { name: "I need help" }).click();
  await expect(page.getByText("› My problem: pricing, staff.")).toHaveCount(1);
  await expect(page.getByText(/What work do you do/)).toBeVisible();
});

test("keyboard alone, in English", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await page.goto(base);
  const tabTo = async (name: string) => {
    for (let i = 0; i < 40; i++) {
      await page.keyboard.press("Tab");
      if ((await page.evaluate(() => document.activeElement?.textContent?.trim())) === name) return;
    }
    throw new Error(`could not reach "${name}" with Tab`);
  };
  await tabTo("English"); await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "I need help" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByText(/^Hello, I am Saathi/)).toBeVisible();
  await tabTo("Type instead"); await page.keyboard.press("Enter");
  await expect(page.getByLabel("Type your answer")).toBeFocused();
  await page.keyboard.type("Business is slow");
  await page.keyboard.press("Enter");
  await expect(page.getByText(/What work do you do/)).toBeVisible();
  await tabTo("Tailoring"); await page.keyboard.press("Enter");
  await expect(page.getByText("Which town or district is your work in?")).toBeVisible();
});

for (const size of [{ width: 360, height: 780 }, { width: 1280, height: 800 }]) {
  test(`typed worked example at ${size.width} px: the account shows a loss of Rs 5, then Rs 120`, async ({ page }) => {
    await page.setViewportSize(size);
    await page.goto(base);
    await page.getByRole("button", { name: "English" }).click();
    await page.getByRole("button", { name: "I need help" }).click();
    await page.getByRole("button", { name: "Type instead" }).click();
    const box = page.getByLabel("Type your answer");
    const send = async (text: string, next: RegExp) => {
      await box.fill(text);
      await page.getByRole("button", { name: "Send" }).click();
      await expect(page.getByText(next).last()).toBeVisible();
    };
    // Each answer waits for Saathi's next line, as she would.
    const tap = async (name: string, next: RegExp) => {
      await page.getByRole("button", { name, exact: true }).click();
      await expect(page.getByText(next).last()).toBeVisible();
    };
    await send("I need a loan for my pickles", /Is your work Food\?/);
    await tap("Yes", /Which town or district/);
    await send("Thanjavur", /let us look at your numbers/);
    await tap("Let us start", /by the jar, by the kilo/);
    await tap("By the jar", /What price do you sell one jar for\?/);
    await page.getByRole("button", { name: "Type instead" }).click();
    await send("90", /materials for one jar/);
    await send("70", /packing for one jar/);
    await send("9", /each month for rent/);
    await send("2400", /How many do you sell/);
    await send("150", /You lose 5 rupees each time\. A loan would add to this\./);

    const book = page.getByRole("region", { name: "Your account" }); // the copy hidden at this width is not in the tree
    await expect(book).toContainText("Full cost of one jar₹95");
    await expect(book).toContainText("−₹5");
    expect(await noSidewaysScroll(page)).toBe(true);
    await page.screenshot({ path: `team/A/reports/phase-A2-account-${size.width}.png`, fullPage: true });

    await page.getByRole("button", { name: "Fix the price first" }).click();
    await expect(page.getByText(/Sell one jar for 120 rupees.*3,750 rupees a month/)).toBeVisible();
    // Needs scripts/demo-stories.mts run once on this database.
    await tap("No", /^From 3 stories, some of them demo stories, try this\. 1\. Write down/);
    await tap("Hear a story", /^A demo story\. I made lemon pickle/);
    await tap("Hear another", /^A demo story\. I stitched blouses/);
  });
}
