import { expect, test } from "@playwright/test";
import { searchIndex } from "../src/lib/searchIndex";

/**
 * Obchód wszystkich podstron w silniku Safari (telefon) i Firefoksie (komputer):
 * strona się otwiera, nie zgłasza błędów i nie przewija się w bok.
 * Uruchamiają go tylko projekty „safari” i „firefox” z playwright.config.ts.
 */
const ROUTES = [...new Set(searchIndex.map((s) => s.href).filter((href) => !href.includes("#")))];

for (const href of ROUTES) {
  test(`działa: ${href}`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    const response = await page.goto(`/pl${href === "/" ? "" : href}`);
    expect(response?.status()).toBe(200);
    await expect(page.locator("h1").first()).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, "poziome przewijanie").toBeLessThanOrEqual(1);
    expect(errors).toEqual([]);
  });
}
