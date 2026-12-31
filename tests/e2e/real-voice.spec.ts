// Real Sarvam and Gemini: one Tamil clip through the microphone, timed. Costs well under Rs 1.
// Run against a server started with PROVIDERS=real:
//   E2E_REAL=1 E2E_URL=http://localhost:3101 E2E_AUDIO=content/private/tts.wav npx playwright test tests/e2e/real-voice.spec.ts
import { expect, test } from "@playwright/test";

const audio = process.env.E2E_AUDIO ?? "content/private/tts.wav";
test.skip(!process.env.E2E_REAL, "needs E2E_REAL=1 and a PROVIDERS=real server");
test.use({
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream", `--use-file-for-fake-audio-capture=${audio}`] },
  permissions: ["microphone"],
});

test("Tamil voice with real providers: reply text and voice times", async ({ page }) => {
  test.setTimeout(120_000);
  await page.goto(process.env.E2E_URL ?? "http://localhost:3101");
  await page.getByRole("button", { name: "தமிழ்" }).click();
  await page.getByRole("button", { name: "எனக்கு உதவி வேண்டும்" }).click();
  await expect(page.getByText(/^வணக்கம், நான் சாத்தி/)).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(3000); // let the hello play out, and warm the routes

  for (let round = 1; round <= 2; round++) {
    const before = await page.locator("ol li").count();
    await page.getByRole("button", { name: "பேசுங்கள்" }).click();
    await page.waitForTimeout(5000);
    const sent = Date.now();
    const audioAsked = page.waitForResponse((r) => r.url().includes("/api/audio/"), { timeout: 30_000 });
    await page.getByRole("button", { name: /கேட்கிறேன்/ }).click();
    await expect(page.locator("ol li")).toHaveCount(before + 2, { timeout: 30_000 }); // her words + the last question moved up
    const textMs = Date.now() - sent;
    const voice = await audioAsked;
    await voice.finished();
    const heard = (await page.locator("ol li").nth(before + 1).innerText()).replace(/\s+/g, " ");
    console.log(`round ${round}: heard "${heard}", reply text ${textMs} ms, reply voice ready ${Date.now() - sent} ms (status ${voice.status()})`);
    console.log(`  Saathi now asks: ${await page.locator("[aria-live] p").innerText()}`);
  }
});
