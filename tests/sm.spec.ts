import { test, expect, type BrowserContext, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { createHmac } from "node:crypto";

/*
 * System motywacyjny - ekrany w Strefie Działacza.
 *
 * Wszystkie testy dzielą jedną bazę PGlite serwera testowego
 * (SM_PGLITE_DIR w playwright.config.ts), a `beforeEach` ją czyści i wstawia
 * fixture od nowa - stąd tryb szeregowy: równoległe testy nadpisywałyby sobie
 * nawzajem dane w połowie sprawdzania.
 *
 * Czas: serwer testowy czyta „teraz” z ciasteczka `sm-now` (tylko gdy ustawione
 * SM_PGLITE_DIR i SM_TEST_SEED=1 - patrz smNow() w src/lib/sm/db.ts).
 */
test.describe.configure({ mode: "serial" });

// Ten sam sekret co w playwright.config.ts (webServer.env) - tylko do testów.
const TEST_AUTH_SECRET = "playwright-only-secret-0123456789abcdef";

/** 3 stycznia 2027, 10:00 w Warszawie - okno ocen za grudzień 2026 otwarte. */
const W_OKNIE = "2027-01-03T09:00:00.000Z";
/** 10 stycznia 2027 - okno za grudzień zamknięte, następne od 1 lutego. */
const PO_OKNIE = "2027-01-10T11:00:00.000Z";

interface Ids {
  mosty: { projektId: string; kg: string; wice: string; czLogistyka: string };
  dniAdaptacyjne: { projektId: string };
}

let ids: Ids;

function sessionToken(email: string): string {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({ email, name: "Test", iat: now, exp: now + 60 * 60 * 1000 }),
  ).toString("base64url");
  const sig = createHmac("sha256", TEST_AUTH_SECRET).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

async function zaloguj(context: BrowserContext, email: string, teraz = W_OKNIE) {
  await context.addCookies([
    { name: "ssuew_session", value: sessionToken(email), domain: "localhost", path: "/" },
    { name: "sm-now", value: teraz, domain: "localhost", path: "/" },
  ]);
}

const osoba = (page: Page, imie: string) => page.getByRole("group", { name: new RegExp(imie) });

async function ocen(page: Page, imie: string, ocena: number) {
  await osoba(page, imie).getByRole("radio", { name: String(ocena), exact: true }).first().check();
}

async function seed(request: import("@playwright/test").APIRequestContext, data: Record<string, unknown> = {}) {
  const res = await request.post("/api/sm/test-seed", { data });
  expect(res.ok()).toBe(true);
  ids = (await res.json()).ids;
}

test.beforeEach(async ({ page, request }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => localStorage.setItem("ssuew-consent", "rejected"));
  await seed(request);
});

test("niezalogowany wraca do Strefy z listy i z formularza", async ({ page }) => {
  await page.goto("/pl/strefa-dzialacza/oceny");
  await expect(page).toHaveURL(/\/pl\/strefa-dzialacza$/);
  await page.goto(`/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}`);
  await expect(page).toHaveURL(/\/pl\/strefa-dzialacza$/);
});

test("Team „Logistyka”: lista prowadzi do formularza z dokładnie trzema osobami", async ({ page, context }) => {
  await zaloguj(context, "team1@samorzad.ue.wroc.pl");
  await page.goto("/pl/strefa-dzialacza/oceny");
  const pozycja = page.getByRole("listitem").filter({ hasText: "Mosty Ekonomiczne" });
  await expect(pozycja).toContainText("grudzień 2026");
  await expect(pozycja).toContainText("Do oddania");
  await expect(pozycja).toContainText(/5\sstycznia/);
  await expect(page.getByText("Dni Adaptacyjne")).toHaveCount(0);
  // \s, nie spacja: po „w” stoi twarda spacja (src/lib/typografia.ts).
  await expect(page.getByText(/Oceny przechowujemy w\sbazie danych w\sUnii Europejskiej/)).toBeVisible();

  await pozycja.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}$`));

  for (const [imie, funkcja] of [
    ["Anna Koordynatorska", "Koordynator"],
    ["Bartosz Wicekoordynator", "Wicekoordynator"],
    ["Celina Logistyczna", "Członek Zarządu"],
  ]) {
    await expect(osoba(page, imie)).toBeVisible();
    await expect(osoba(page, imie)).toContainText(funkcja);
  }
  // Jedna skala 0-10 na osobę - bez pytań projektowca w fixture.
  await expect(page.getByRole("radio", { name: "0", exact: true })).toHaveCount(3);
  for (const obcy of ["Dawid Piarowski", "Filip Teamowy", "Gabriela Teamowa", "Hubert Teamowy", "Iga Wiceprzewodnicząca"]) {
    await expect(page.getByText(obcy)).toHaveCount(0);
  }
  // Oceniający widzi tylko imię, nazwisko i funkcję - bez adresów.
  await expect(page.locator("main")).not.toContainText("@samorzad.ue.wroc.pl");
});

test("brak oceny jednej osoby: błąd przy polu i nic nie zapisane; potem zapis i ponowne wejście", async ({ page, context }) => {
  await zaloguj(context, "team1@samorzad.ue.wroc.pl");
  const adres = `/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}`;
  await page.goto(adres);

  await ocen(page, "Anna Koordynatorska", 8);
  await ocen(page, "Bartosz Wicekoordynator", 7);
  await page.getByRole("button", { name: "Wyślij oceny" }).click();

  await expect(page.getByRole("alert").first()).toBeVisible();
  const celina = osoba(page, "Celina Logistyczna");
  await expect(celina.getByText(/Brakuje oceny/)).toBeVisible();
  await expect(celina.getByRole("radio", { name: "0", exact: true })).toBeFocused();
  await expect(page.getByText(/Oceny oddane/)).toHaveCount(0);

  await page.reload();
  await expect(osoba(page, "Anna Koordynatorska").getByRole("radio", { name: "8", exact: true })).not.toBeChecked();

  await ocen(page, "Anna Koordynatorska", 8);
  await osoba(page, "Anna Koordynatorska").getByLabel(/Uzasadnienie/).fill("Trzyma cały harmonogram w ryzach.");
  await ocen(page, "Bartosz Wicekoordynator", 7);
  await ocen(page, "Celina Logistyczna", 10);
  await page.getByLabel(/Wyróżnienie miesiąca/).selectOption({ label: "Celina Logistyczna" });
  await page.getByLabel(/Dodatkowy komentarz/).fill("Dobry miesiąc.");
  await page.getByRole("button", { name: "Wyślij oceny" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Oceny oddane - możesz je poprawić do 5\sstycznia\s2027,\s23:59/ })).toBeVisible();

  await page.reload();
  await expect(osoba(page, "Anna Koordynatorska").getByRole("radio", { name: "8", exact: true })).toBeChecked();
  await expect(osoba(page, "Bartosz Wicekoordynator").getByRole("radio", { name: "7", exact: true })).toBeChecked();
  await expect(osoba(page, "Celina Logistyczna").getByRole("radio", { name: "10", exact: true })).toBeChecked();
  await expect(osoba(page, "Anna Koordynatorska").getByLabel(/Uzasadnienie/)).toHaveValue("Trzyma cały harmonogram w ryzach.");
  await expect(page.getByLabel(/Wyróżnienie miesiąca/)).toHaveValue(ids.mosty.czLogistyka);
  await expect(page.getByLabel(/Dodatkowy komentarz/)).toHaveValue("Dobry miesiąc.");

  await page.goto("/pl/strefa-dzialacza/oceny");
  await expect(page.getByRole("listitem").filter({ hasText: "Mosty Ekonomiczne" })).toContainText("Oddane");
});

test("osoba spoza projektu i zły adres dostają 404", async ({ page, context }) => {
  await zaloguj(context, "da.kg@samorzad.ue.wroc.pl");
  let res = await page.goto(`/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}`);
  expect(res?.status()).toBe(404);
  res = await page.goto("/pl/strefa-dzialacza/oceny/00000000-0000-4000-8000-000000000000");
  expect(res?.status()).toBe(404);
  res = await page.goto("/pl/strefa-dzialacza/oceny/nie-uuid");
  expect(res?.status()).toBe(404);
});

test("strona formularza nie trafia do wspólnej pamięci podręcznej", async ({ page, context }) => {
  await zaloguj(context, "team1@samorzad.ue.wroc.pl");
  for (const adres of ["/pl/strefa-dzialacza/oceny", `/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}`]) {
    const res = await page.goto(adres);
    expect(res?.status()).toBe(200);
    expect(res?.headers()["cache-control"] ?? "").toMatch(/private|no-store/);
  }
});

test("Działacz bez projektu: uczciwy komunikat", async ({ page, context }) => {
  await zaloguj(context, "ala@samorzad.ue.wroc.pl");
  await page.goto("/pl/strefa-dzialacza/oceny");
  await expect(page.getByText("Nie oceniasz w żadnym projekcie w tym miesiącu.")).toBeVisible();
});

test("po zamknięciu okna: zapowiedź następnego i formularz tylko do odczytu", async ({ page, context, request }) => {
  await seed(request, { ocenyDniAdaptacyjne: true });
  await zaloguj(context, "da.kg@samorzad.ue.wroc.pl", PO_OKNIE);
  await page.goto("/pl/strefa-dzialacza/oceny");
  await expect(page.getByText(/Następne oceny od 1\slutego/)).toBeVisible();
  const pozycja = page.getByRole("listitem").filter({ hasText: "Dni Adaptacyjne" });
  await expect(pozycja).toContainText("Oddane");

  await pozycja.getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/oceny/${ids.dniAdaptacyjne.projektId}$`));
  const radio = osoba(page, "Karolina Wicekoordynatorka").getByRole("radio", { name: "8", exact: true });
  await expect(radio).toBeChecked();
  await expect(radio).toBeDisabled();
  await expect(page.getByRole("button", { name: "Wyślij oceny" })).toHaveCount(0);
  await expect(page.getByText(/Okno ocen zamknęło się/)).toBeVisible();
});

test("wersja angielska listy", async ({ page, context }) => {
  await zaloguj(context, "team1@samorzad.ue.wroc.pl");
  await page.goto("/en/strefa-dzialacza/oceny");
  await expect(page.getByRole("heading", { level: 1, name: "Monthly ratings" })).toBeVisible();
  await expect(page.getByRole("listitem").filter({ hasText: "Mosty Ekonomiczne" })).toContainText("December 2026");
});

for (const width of [1440, 375]) {
  test(`lista i formularz bez naruszeń dostępności (${width}px)`, async ({ page, context }) => {
    await zaloguj(context, "team1@samorzad.ue.wroc.pl");
    await page.setViewportSize({ width, height: 1000 });
    for (const adres of ["/pl/strefa-dzialacza/oceny", `/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}`]) {
      await page.goto(adres);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const wynik = await new AxeBuilder({ page }).include("main").analyze();
      expect(wynik.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }
    // Stan błędu też musi przejść axe (komunikaty przy polach, podsumowanie).
    await page.getByRole("button", { name: "Wyślij oceny" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    const wynik = await new AxeBuilder({ page }).include("main").analyze();
    expect(wynik.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  });
}
