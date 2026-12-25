import AxeBuilder from "@axe-core/playwright";
import { expect, test, type BrowserContext, type Page } from "@playwright/test";

/** Signs in the way a returning visitor is: with a session cookie. */
const signIn = async (context: BrowserContext, baseURL: string) => {
  const encode = (value: object) =>
    Buffer.from(JSON.stringify(value)).toString("base64url");
  const id = crypto.randomUUID();
  const expires_at = Math.floor(Date.now() / 1000) + 3600;
  const session = {
    access_token: `${encode({ alg: "none" })}.${encode({ sub: id, exp: expires_at })}.x`,
    refresh_token: "pretend",
    token_type: "bearer",
    expires_in: 3600,
    expires_at,
    user: { id, email: "a@example.com", app_metadata: {}, user_metadata: {} },
  };
  await context.addCookies([
    {
      name: "sb-localhost-auth-token",
      value: `base64-${encode(session)}`,
      url: baseURL,
    },
  ]);
};

/** Starts the first song on the home page, and opens the full player on phones. */
const playFirstSong = async (page: Page) => {
  await page.goto("/");
  const card = page
    .getByRole("listitem")
    .getByRole("button", { name: /^Play / })
    .first();
  const [, title] = /^Play (.+)by /.exec((await card.textContent())!)!;
  await card.click();

  const mini = page.getByRole("button", { name: /^Open player/ });
  const bar = page.getByRole("region", { name: "Player" });
  await expect(bar).toContainText(title);
  if (!(await mini.isVisible())) return { title, player: bar };
  await mini.click();
  return { title, player: page.getByRole("dialog") };
};

test("a visitor can play music without an account", async ({ page }) => {
  const { title, player } = await playFirstSong(page);
  await expect(player.getByRole("slider", { name: "Seek" })).toHaveAttribute(
    "aria-valuetext",
    /^0:0[1-9] of/
  );
  await player.getByRole("button", { name: "Next track" }).click();
  await expect(player).not.toContainText(title);
});

test("search finds songs by artist, and says so when it finds none", async ({
  page,
}) => {
  await page.goto("/search");
  const field = page.getByRole("searchbox");
  await field.fill("grandbrother");
  await expect(page).toHaveURL(/title=grandbrother/);
  await expect(
    page.getByRole("button", { name: /^Play .+ by Grandbrother/ }).first()
  ).toBeVisible();

  await field.fill("nothing is called this");
  await expect(page.getByRole("main")).toContainText(/no results/i);
});

test("liking a song asks a visitor to log in", async ({ page }) => {
  await playFirstSong(page);
  await page.getByRole("button", { name: "Add to liked songs" }).click();
  await expect(page.getByRole("dialog", { name: /log in/i })).toBeVisible();
});

test("a playlist stays private until its owner shares it", async ({
  page,
  context,
  browser,
  baseURL,
  isMobile,
}) => {
  await signIn(context, baseURL!);
  const guest = await (await browser.newContext()).newPage();

  await page.goto("/");
  // Phones have no sidebar, so there it is in the account menu.
  if (isMobile) await page.getByRole("button", { name: "Your account" }).click();
  await page.getByRole("button", { name: "New playlist" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name").fill("Night drive");
  await dialog.getByRole("button", { name: "Create" }).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/\/playlist\/\d+/);
  if (!isMobile) {
    await expect(page.getByRole("link", { name: "Night drive" })).toBeVisible();
  }

  await guest.goto(page.url());
  await expect(guest.getByText("Night drive")).toHaveCount(0);

  await page.getByRole("button", { name: /edit/i }).click();
  await dialog.getByRole("checkbox").check();
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(page.getByText("Public playlist")).toBeVisible();

  await guest.reload();
  await expect(guest.getByRole("heading", { name: "Night drive" })).toBeVisible();
  await expect(guest.getByRole("button", { name: /edit/i })).toHaveCount(0);
});

test("subscribing leads to Stripe's checkout page", async ({
  page,
  context,
  baseURL,
}) => {
  const checkout = "https://checkout.stripe.com/c/pay/pretend";
  await page.route("**/api/create-checkout-session", (route) => {
    expect(route.request().postDataJSON().price.id).toBe("price_pretend");
    return route.fulfill({ json: { url: checkout } });
  });
  await page.route(checkout, (route) => route.fulfill({ body: "Pay here" }));

  await signIn(context, baseURL!);
  await page.goto("/account");
  await page.getByRole("button", { name: /premium|subscribe/i }).click();
  await page.getByRole("button", { name: "Subscribe for $5 a month" }).click();
  await expect(page).toHaveURL(checkout);
});

test("a room invitation asks a visitor to log in", async ({ page }) => {
  await page.goto("/room/k7qx2m");
  await expect(page).toHaveTitle("Room K7QX2M | Earshot");
  await expect(page.getByRole("dialog")).toContainText(/log in/i);
});

test("search engines and link previews get what they need", async ({
  page,
  request,
}) => {
  const sitemap = await (await request.get("/sitemap.xml")).text();
  const artist = /\/artist\/[^<]+/.exec(sitemap)![0];
  expect(await (await request.get("/robots.txt")).text()).toContain("sitemap.xml");

  await page.goto(artist);
  const meta = (name: string) =>
    page.locator(`meta[property="og:${name}"]`).getAttribute("content");
  const name = await page.getByRole("heading", { level: 1 }).textContent();
  expect(await meta("title")).toContain(name);
  expect(await meta("description")).toContain(name);
  expect(await meta("image")).toContain("opengraph-image");
});

test("the old address leads to the same page on the new one", async ({ request }) => {
  const visit = (path: string, method = "GET") =>
    request.fetch(path, {
      method,
      headers: { host: "spotify-2-o.vercel.app" },
      maxRedirects: 0,
    });
  for (const path of ["/", "/room/K7QX2M?code=abc", "/artist/grandbrother"]) {
    const response = await visit(path);
    expect(response.status()).toBe(308);
    expect(response.headers().location).toBe(`https://earshot-music.vercel.app${path}`);
  }
  // These callers do not follow redirects. 400 means Stripe reached the handler.
  expect((await visit("/api/health")).status()).toBe(200);
  expect((await visit("/api/webhooks", "POST")).status()).toBe(400);
});

test("the health check covers the database and the music", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ database: true, music: true });
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`pages are accessible in ${colorScheme}`, async ({ page }) => {
    await page.emulateMedia({ colorScheme, reducedMotion: "reduce" });
    for (const path of [
      "/",
      "/all",
      "/search?title=night",
      "/credits",
      "/music-room",
    ]) {
      await page.goto(path);
      await expect(page.getByRole("main")).toBeVisible();
      const { violations } = await new AxeBuilder({ page }).analyze();
      expect(violations.map(({ id, nodes }) => [path, id, nodes[0].html])).toEqual([]);
    }
  });
}
