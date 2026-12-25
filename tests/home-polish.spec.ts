import { test, expect } from "@playwright/test";

for (const width of [320, 375, 768, 1440]) {
  test(`główna: nagłówek nie zasłania tytułu przy ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/pl");
    const title = page.locator("#home-hero-title");
    await expect(title).toBeVisible();
    const titleBox = await title.boundingBox();
    const headerBox = await page.locator("header").first().boundingBox();
    expect(titleBox!.y).toBeGreaterThanOrEqual(headerBox!.y + headerBox!.height + 24);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
  });
}

test("menu: przycisk zamknięcia dostępny klawiaturą, zmiana rozmiaru odblokowuje stronę", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("ssuew-consent", "rejected"));
  await page.goto("/pl");
  const toggle = page.locator('button[aria-controls="mobile-menu"]');
  await toggle.click();
  await expect(page.locator("#mobile-menu button").first()).toBeFocused();
  await page.keyboard.press("Shift+Tab");
  await expect(toggle).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator("#mobile-menu")).toHaveCount(0);
  await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
});

test("logo dostępne bez JavaScriptu", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto("/pl");
    await expect(page.locator('header img[src*="logo-dark.svg"]')).toBeVisible();
  } finally {
    await context.close();
  }
});

test("główna: tytuł podzielony na litery czyta się jako całe słowa", async ({ page }) => {
  await page.goto("/pl");
  const h1 = page.getByRole("heading", { level: 1 });
  await expect(h1).toHaveAccessibleName(/^Samorząd Studentów/);
  // Litery do animacji są ukryte przed czytnikiem - inaczej czytałby „S a m o r z ą d”.
  await expect(h1.locator("[data-letter]").first()).toBeAttached();
  expect(await h1.locator("[data-letter]").evaluateAll((els) => els.every((el) => el.closest("[aria-hidden='true']")))).toBe(true);
});

test("telefon: zmiana zakresu w rejestrze nie przesuwa reszty strony", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pl");
  const wiersze = page.locator("#zakresy ol button");
  const wysokosc = () => page.locator("#zakresy").evaluate((el) => Math.round(el.getBoundingClientRect().height));
  await wiersze.first().click();
  const start = await wysokosc();
  for (let i = 1; i < (await wiersze.count()); i += 1) {
    await wiersze.nth(i).click();
    await expect(wiersze.nth(i)).toHaveAttribute("aria-pressed", "true");
    expect(await wysokosc()).toBe(start);
  }
});

test("zdjęcia: ten sam adres daje AVIF albo WebP, zależnie od przeglądarki", async ({ page, request }) => {
  await page.goto("/pl");
  const adres = await page.locator('img[src*="/_img/photos/"]').first().getAttribute("src");
  const typ = async (accept: string) => (await request.get(adres!, { headers: { accept } })).headers()["content-type"];
  expect(await typ("image/avif,image/webp,*/*")).toBe("image/avif");
  expect(await typ("image/webp,*/*")).toBe("image/webp");
});

test("telefon: ściana zdjęć w hero płynie sama i nie reaguje na przewijanie", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/pl");
  const sciezki = page.locator('[data-column="1"] > div, [data-column="2"] > div');
  await expect(sciezki).toHaveCount(2);
  const polozenie = () => sciezki.evaluateAll((els) => els.map((el) => getComputedStyle(el).transform));

  // Płynie bez końca, także długo po wejściu na stronę.
  const stan = await sciezki.evaluateAll((els) =>
    els.flatMap((el) => el.getAnimations().map((a) => ({ stan: a.playState, koniec: String(a.effect!.getComputedTiming().endTime) }))),
  );
  expect(stan).toEqual([{ stan: "running", koniec: "Infinity" }, { stan: "running", koniec: "Infinity" }]);
  const przed = await polozenie();
  await expect.poll(async () => (await polozenie()).every((p, i) => p !== przed[i])).toBe(true);

  // Poza ekranem śpi, a po powrocie płynie dalej.
  const stany = () => sciezki.evaluateAll((els) => els.map((el) => getComputedStyle(el).animationPlayState));
  await page.evaluate(() => window.scrollTo({ top: 4000, behavior: "instant" }));
  await expect.poll(stany).toEqual(["paused", "paused"]);
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
  await expect.poll(stany).toEqual(["running", "running"]);

  // Po zatrzymaniu zegara samo przewijanie niczego nie przesuwa.
  // `ready`: pauza działa dopiero od następnej klatki, wcześniej ściana jeszcze drgnie.
  await sciezki.evaluateAll((els) =>
    Promise.all(els.flatMap((el) => el.getAnimations().map((a) => { a.pause(); return a.ready.then(() => null); }))),
  );
  const start = await polozenie();
  for (const y of [200, 600, 1100]) {
    await page.evaluate((v) => window.scrollTo({ top: v, behavior: "instant" }), y);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(y);
    expect(await polozenie()).toEqual(start);
  }
});

test("karuzela partnerów: żaden kafelek nie jest pusty", async ({ page }) => {
  await page.goto("/pl");
  const pas = page.locator('section[aria-labelledby="trust-strip-title"]');
  await pas.scrollIntoViewIfNeeded();
  const puste = () =>
    pas.locator("ul[class*=group] li").evaluateAll((els) =>
      els.filter((el) => !el.textContent?.trim() && !el.querySelector("img")?.naturalWidth).length,
    );
  expect(await pas.locator("ul[class*=group] li").count()).toBeGreaterThan(0);
  await expect.poll(puste, { timeout: 20_000 }).toBe(0);
});

test("logotypy na drugi motyw są pobrane przed jego zmianą", async ({ page }) => {
  await page.goto("/pl/partnerzy");
  const kafelki = page.locator('[role="tab"]:has(img)');
  await kafelki.first().scrollIntoViewIfNeeded();
  const niepobrane = (selektor: string) =>
    page.locator(selektor).evaluateAll((els) => els.filter((el) => !(el as HTMLImageElement).naturalWidth).length);
  await expect(page.locator('[role="tab"] img')).toHaveCount((await kafelki.count()) * 2);
  await expect.poll(() => niepobrane('[role="tab"] img'), { timeout: 20_000 }).toBe(0);
  await expect.poll(() => niepobrane("header a img"), { timeout: 20_000 }).toBe(0);
  // Widać zawsze dokładnie jedną wersję.
  for (const ciemny of [false, true]) {
    await page.evaluate((d) => document.documentElement.classList.toggle("dark", d), ciemny);
    await expect(kafelki.first().locator("img").nth(ciemny ? 1 : 0)).toBeVisible();
    await expect(kafelki.first().locator("img").nth(ciemny ? 0 : 1)).toBeHidden();
  }
});
