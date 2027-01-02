// "When something fails" in docs/ARCHITECTURE.md, the rows her screen handles. The rest are in tests/unit/fallbacks.test.ts.
// Needs the PROVIDERS=fake server on 3100. Each test breaks one thing in the browser, and deletes its founder at the end.
import { expect as baseExpect, test, type Page } from "@playwright/test";

const base = process.env.E2E_URL ?? "http://localhost:3100";
const expect = baseExpect.configure({ timeout: 20_000 });
test.setTimeout(90_000);
test.use({
  launchOptions: { args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"] },
  permissions: ["microphone"],
});
test.afterEach(async ({ page }) => { expect((await page.request.post(`${base}/api/delete-me`)).status()).toBe(200); });

async function start(page: Page) {
  await page.goto(base);
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "I need help" }).click();
  await expect(page.getByText(/^Hello, I am Saathi/)).toBeVisible();
}

test("speech to text down: she is asked to type, with the keyboard open", async ({ page }) => {
  await page.route("**/api/voice", (r) => r.fulfill({ status: 503, json: { error: "voice_unavailable" } }));
  await start(page);
  await page.getByRole("button", { name: "Speak" }).click();
  await page.waitForTimeout(1200);
  await page.getByRole("button", { name: /Listening/ }).click();
  await expect(page.getByText("I could not hear that. Please type it.")).toBeVisible();
  await expect(page.getByLabel("Type your answer")).toBeFocused();
});

test("Saathi's voice down: the phone's own voice says the line", async ({ page }) => {
  await page.addInitScript(() => {
    const said: string[] = [];
    Object.assign(window, { said });
    Object.defineProperty(window, "speechSynthesis", { value: { cancel() {}, getVoices: () => [{ lang: "en-IN", name: "test" }],
      speak: (u: { text: string; onend: () => void }) => { said.push(u.text); u.onend(); } } });
    Object.defineProperty(window, "SpeechSynthesisUtterance", { value: class { constructor(public text: string) {} } });
  });
  await page.route("**/api/audio/*", (r) => r.fulfill({ status: 503, json: { error: "voice_unavailable" } }));
  await start(page);
  await expect.poll(() => page.evaluate(() => (window as unknown as { said: string[] }).said[0])).toMatch(/^Hello, I am Saathi/);
});

test("live updates down: the page finds news by itself within a few seconds", async ({ page }) => {
  let sockets = 0;
  await page.routeWebSocket(/realtime/, (ws) => { sockets++; void ws.close(); });
  await start(page);
  const sent = Date.now(); // the message arrives behind the page's back, as another person's would
  expect((await page.request.post(`${base}/api/say`, { data: { clientId: crypto.randomUUID(), text: "business is slow" } })).status()).toBe(200);
  await expect(page.getByText(/What work do you do/)).toBeVisible();
  console.log(`no live channel (${sockets} sockets refused): shown ${Date.now() - sent} ms after it was sent`);
  expect(sockets).toBeGreaterThan(0);
});

test("weak network: the note stays with Send again, survives a reload, and arrives once", async ({ page }) => {
  await start(page);
  await page.getByRole("button", { name: "Type instead" }).click();
  // The worst case: the server got it, but the answer was lost on the way back.
  await page.route("**/api/say", async (r) => { await r.fetch(); await r.abort(); });
  await page.getByLabel("Type your answer").fill("business is slow");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("No internet. Your message is saved.")).toBeVisible();
  await page.unroute("**/api/say");
  await page.reload();
  await page.getByRole("button", { name: "Send again" }).click();
  await expect(page.getByRole("button", { name: "Send again" })).toHaveCount(0);
  const s = await (await page.request.get(`${base}/api/state`)).json();
  expect(s.messages.filter((m: { text: string }) => m.text === "business is slow")).toHaveLength(1);
  expect(s.step).toBe("FIELD");
});
