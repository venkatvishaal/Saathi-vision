// The team page on a phone: a wrong code, then a helper is checked, a story is approved and a founder jumps to day 5.
// PROVIDERS=fake on 3100, TEAM_TOKEN in .env.local, live Supabase. The story approval is caught in the browser, so no founder hears a test story.
import { expect, test } from "@playwright/test";

process.loadEnvFile(".env.local");
const base = process.env.E2E_URL ?? "http://localhost:3100";

test("the team checks a helper, approves a story and jumps a founder to day 5", async ({ browser }) => {
  test.setTimeout(90_000);
  const person = async () => {
    const p = await (await browser.newContext()).newPage();
    await p.goto(base);
    await p.getByRole("button", { name: "English" }).click();
    return p;
  };
  const post = async (p: Awaited<ReturnType<typeof person>>, path: string, data: object) => {
    const r = await p.request.post(`${base}/api/${path}`, { data });
    expect(r.status(), path).toBe(200);
    return r.json();
  };
  const [helper, founder] = await Promise.all([person(), person()]);
  const name = `Test team ${Date.now()}`, place = `Testville ${Date.now()}`;
  try {
    await helper.getByRole("button", { name: "I can help others" }).waitFor();
    await founder.getByRole("button", { name: "I need help" }).click();
    await expect(founder.getByText(/Hello, I am Saathi/)).toBeVisible();
    await helper.getByRole("button", { name: "I can help others" }).click();
    await helper.getByLabel("Your name").fill(name);
    await helper.getByLabel("Your work").selectOption("food");
    await helper.getByLabel("Town or district").fill("Salem");
    await helper.getByRole("button", { name: "Join" }).click();
    await expect(helper.getByText(/The team will call you to check/)).toBeVisible();
    await post(helper, "helper/profile", { do: "save", text: "I raised the price in my pickle shop and buyers stayed.", workKind: "founder", sectors: ["food"], solved: ["pricing"], share: true });
    for (const [path, more] of [["say", { text: "I need a loan for my pickles" }], ["choose", { choice: "yes" }], ["say", { text: place }], ["choose", { choice: "start" }], ["choose", { choice: "jar" }],
      ["say", { text: "90" }], ["say", { text: "70" }], ["say", { text: "9" }], ["say", { text: "2400" }], ["say", { text: "150" }], ["choose", { choice: "fix" }], ["choose", { choice: "yes" }]] as const)
      await post(founder, path, { clientId: crypto.randomUUID(), ...more });

    const team = await (await browser.newContext({ viewport: { width: 360, height: 780 } })).newPage();
    await team.goto(`${base}/team`);
    await team.getByLabel("Team code").fill("not-the-right-code-at-all");
    await team.getByRole("button", { name: "Open", exact: true }).click();
    await expect(team.getByText("That code is not right.")).toBeVisible();
    await team.getByLabel("Team code").fill(process.env.TEAM_TOKEN!);
    await team.getByRole("button", { name: "Open", exact: true }).click();

    const waiting = team.getByRole("region", { name: "Helpers to check" }).getByRole("article", { name });
    await expect(waiting).toContainText("Solved: pricing");
    await waiting.getByRole("button", { name: "I talked to them. Verify" }).click();
    const checked = team.getByRole("region", { name: "Checked helpers" }).getByRole("article", { name });
    await expect(checked).toBeVisible();
    expect((await (await helper.request.get(`${base}/api/state`)).json()).me.verified).toBe(true);
    team.on("dialog", (d) => void d.accept());
    await checked.getByRole("button", { name: "Stop sending founders" }).click();
    await expect(waiting).toBeVisible();

    const sent = team.waitForRequest((r) => r.url().endsWith("/api/team/story"));
    await team.route("**/api/team/story", (r) => r.fulfill({ json: { ok: true } }));
    const draft = team.getByRole("region", { name: "Stories to approve" }).getByRole("article").filter({ hasText: name });
    await draft.getByLabel("Tamil").fill("விலையை உயர்த்தினேன்.");
    await draft.getByRole("button", { name: "Approve" }).click();
    expect((await sent).postDataJSON()).toMatchObject({ approved: true, textTa: "விலையை உயர்த்தினேன்.", textEn: "I raised the price in my pickle shop and buyers stayed." });

    const her = team.getByRole("region", { name: "Founders, newest first" }).getByRole("article").filter({ hasText: place });
    await her.getByRole("button", { name: "Jump to day 5 (simulated)" }).click();
    await expect(her).toContainText("Step: DAY5");
    await expect(founder.getByText("Demo: 5 days skipped").last()).toBeVisible({ timeout: 20_000 });

    expect(await team.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    expect(team.url()).toBe(`${base}/team`);
    await team.evaluate(() => scrollTo(0, 0));
    await team.screenshot({ path: "test-results/team-360.png" });
    await team.getByRole("button", { name: "Lock this page" }).click();
    await team.reload();
    await expect(team.getByLabel("Team code")).toBeVisible();
  } finally {
    for (const p of [helper, founder]) await p.request.post(`${base}/api/delete-me`);
  }
});
