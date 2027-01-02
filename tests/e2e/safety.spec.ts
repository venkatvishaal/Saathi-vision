// docs/SECURITY.md against the live Supabase project: what a signed-in stranger with the public key can reach.
import { createServerClient } from "@supabase/ssr";
import { expect, test } from "@playwright/test";

process.loadEnvFile(".env.local");
const base = process.env.E2E_URL ?? "http://localhost:3100";

test("a stranger cannot read, write or listen to another founder's data, and delete-me leaves nothing", async ({ page }) => {
  test.setTimeout(90_000);
  // The founder whose data is at stake.
  await page.goto(base);
  await page.getByRole("button", { name: "English" }).click();
  await page.getByRole("button", { name: "I need help" }).click();
  await expect(page.getByText(/^Hello, I am Saathi/)).toBeVisible({ timeout: 20_000 });
  const her = (await (await page.request.get(`${base}/api/state`)).json()).me.id as string;
  const form = { clientId: crypto.randomUUID(), audio: { name: "clip", mimeType: "audio/webm", buffer: Buffer.from("I make pickles") } };
  expect((await page.request.post(`${base}/api/voice`, { multipart: form })).status()).toBe(200);
  const messages = (await (await page.request.get(`${base}/api/state`)).json()).messages as { id: number; who: string }[];
  const clip = messages.find((m) => m.who === "me")!.id;

  // The stranger: signed in, with the same public key every browser has.
  const jar = new Map<string, string>();
  const stranger = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: { getAll: () => [...jar].map(([name, value]) => ({ name, value })), setAll: (l) => { for (const c of l) jar.set(c.name, c.value); } },
  });
  const signedIn = await stranger.auth.signInAnonymously();
  expect(signedIn.error).toBeNull();
  const me = signedIn.data.user!.id;
  const headers = { cookie: [...jar].map(([name, value]) => `${name}=${encodeURIComponent(value)}`).join("; "), "content-type": "application/json" };
  try {
    for (const [table, column] of [["messages", "feed_id"], ["people", "id"], ["checks", "founder_id"]] as const)
      expect((await stranger.from(table).select("*").eq(column, her)).data, table).toEqual([]);
    for (const table of ["conversations", "requests", "offers", "chats", "stories", "followups", "consents", "rate_limits", "usage_daily"])
      expect((await stranger.from(table).select("*").limit(1)).error?.code, table).toBe("42501"); // permission denied
    expect((await stranger.from("messages").insert({ feed_id: her, who: "saathi", body: "hi" })).error?.code).toBe("42501");
    expect((await stranger.from("people").update({ verified: true }).eq("id", me)).error?.code).toBe("42501");
    expect((await stranger.rpc("accept_offer", { p_request: her, p_helper: me })).error?.code).toBe("42501");
    expect((await stranger.storage.from("voice").list(her)).data ?? []).toEqual([]);
    expect((await stranger.storage.from("voice").download(`${her}/${form.clientId}.webm`)).data).toBeNull();

    const join = (topic: string, isPrivate: boolean) => new Promise<string>((done) => {
      const c = stranger.channel(topic, { config: { private: isPrivate } });
      c.subscribe((status) => { done(status); setTimeout(() => void stranger.removeChannel(c), 0); });
    });
    await stranger.realtime.setAuth(signedIn.data.session!.access_token);
    const own = await join(`feed:${me}`, true), hers = await join(`feed:${her}`, true), open = await join(`feed:${her}-open`, false);
    console.log(`channels: own ${own}, another person's ${hers}, one made without "private" ${open}`);
    expect([own, hers]).toEqual(["SUBSCRIBED", "CHANNEL_ERROR"]);
    expect(open, '"Allow public access" must be off in the Realtime settings').toBe("CHANNEL_ERROR");

    const joined = await fetch(`${base}/api/join`, { method: "POST", headers, body: JSON.stringify({ role: "founder", lang: "en" }) });
    expect(joined.status).toBe(200);
    expect((await fetch(`${base}/api/audio/${clip}`, { headers, redirect: "manual" })).status).toBe(403);
  } finally {
    await stranger.realtime.disconnect();
    expect((await fetch(`${base}/api/delete-me`, { method: "POST", headers })).status).toBe(200);
  }

  // She deletes everything with the button: the page forgets her, and the session is worth nothing.
  page.on("dialog", (d) => void d.accept());
  await page.getByRole("button", { name: "Delete everything" }).click();
  await expect(page.getByRole("button", { name: "English" })).toBeVisible({ timeout: 20_000 });
  expect((await page.request.get(`${base}/api/state`)).status()).toBe(401);
  // And she can start again on the same phone.
  await page.getByRole("button", { name: "English" }).click();
  await expect(page.getByRole("button", { name: "I need help" })).toBeVisible({ timeout: 20_000 });
  expect((await page.request.post(`${base}/api/delete-me`)).status()).toBe(200);
});
