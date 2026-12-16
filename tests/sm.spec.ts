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
  // Uzasadnienie jest obowiązkowe (min. 20 znaków): bez niego błąd i fokus na polu.
  await page.getByRole("button", { name: "Wyślij oceny" }).click();
  const bartosz = osoba(page, "Bartosz Wicekoordynator");
  await expect(bartosz.getByText(/Napisz uzasadnienie oceny/)).toBeVisible();
  await expect(bartosz.getByLabel(/Uzasadnienie/)).toBeFocused();
  await expect(page.getByText(/Oceny oddane/)).toHaveCount(0);
  await bartosz.getByLabel(/Uzasadnienie/).fill("Pilnuje terminów całego zespołu.");
  await osoba(page, "Celina Logistyczna").getByLabel(/Uzasadnienie/).fill("Świetnie poprowadziła logistykę wyjazdu.");
  await page.getByLabel(/Wyróżnienie miesiąca/).selectOption({ label: "Celina Logistyczna" });
  await page.getByLabel(/Dodatkowy komentarz/).fill("Dobry miesiąc.");
  // Wyróżnienie wymaga uzasadnienia (od 15.12.2026): bez niego błąd i fokus na polu.
  await page.getByRole("button", { name: "Wyślij oceny" }).click();
  const dlaczego = page.getByLabel(/Dlaczego wyróżniasz/);
  await expect(dlaczego).toBeFocused();
  await expect(page.getByRole("alert").filter({ hasText: /Napisz, dlaczego wyróżniasz/ })).toBeVisible();
  await dlaczego.fill("Sama poprowadziła cały wyjazd integracyjny.");
  await expect(page.getByText(/Po wysłaniu ocen nie można już zmienić/)).toBeVisible();
  await page.getByRole("button", { name: "Wyślij oceny" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Oceny oddane\. Po wysłaniu nie można ich już zmienić\./ })).toBeVisible();
  // Formularz oddaje się raz: bez przycisku i bez edycji.
  await expect(page.getByRole("button", { name: "Wyślij oceny" })).toHaveCount(0);

  await page.reload();
  await expect(osoba(page, "Anna Koordynatorska").getByRole("radio", { name: "8", exact: true })).toBeChecked();
  await expect(osoba(page, "Bartosz Wicekoordynator").getByRole("radio", { name: "7", exact: true })).toBeChecked();
  await expect(osoba(page, "Celina Logistyczna").getByRole("radio", { name: "10", exact: true })).toBeChecked();
  await expect(osoba(page, "Anna Koordynatorska").getByLabel(/Uzasadnienie/)).toHaveValue("Trzyma cały harmonogram w ryzach.");
  await expect(page.getByLabel(/Wyróżnienie miesiąca/)).toHaveValue(ids.mosty.czLogistyka);
  await expect(page.getByLabel(/Dodatkowy komentarz/)).toHaveValue("Dobry miesiąc.");
  await expect(page.getByLabel(/Dlaczego wyróżniasz/)).toHaveValue("Sama poprowadziła cały wyjazd integracyjny.");
  await expect(osoba(page, "Anna Koordynatorska").getByRole("radio", { name: "8", exact: true })).toBeDisabled();
  await expect(page.getByRole("button", { name: "Wyślij oceny" })).toHaveCount(0);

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

  // KG ma w karcie drugi odnośnik („Wyniki projektu”) - klikamy nazwę projektu.
  await pozycja.getByRole("link", { name: "Dni Adaptacyjne", exact: true }).click();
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

/* ── Panel projektowca, wyniki dla KG i mnożniki ───────────────────────── */

// Superadmin w testach: magazyn ról jest pusty, więc do panelu projektowca
// wchodzi tylko ten adres (canSee przepuszcza superadmina bez roli).
const SUPERADMIN = "kontakt@samorzad.ue.wroc.pl";
/** 7 stycznia 2027, 10:00 w Warszawie - okno za grudzień zamknięte, wyniki do policzenia. */
const PO_ZAMKNIECIU = "2027-01-07T09:00:00.000Z";

const PANEL = "/pl/strefa-dzialacza/system-motywacyjny";
const sekcja = (page: Page, nazwa: string | RegExp) =>
  page.getByRole("region", typeof nazwa === "string" ? { name: nazwa, exact: true } : { name: nazwa });
const szczegolyOsoby = (page: Page, imie: string) =>
  page.locator("main details").filter({ has: page.locator("summary", { hasText: imie }) });

async function przeliczGrudzien(page: Page, projektId: string) {
  await page.goto(`${PANEL}/${projektId}?m=2026-12`);
  const wyniki = sekcja(page, /^Wyniki/);
  await wyniki.getByRole("button", { name: "Przelicz miesiąc ponownie" }).click();
  await expect(wyniki.getByRole("table")).toBeVisible();
}

test("panel projektowca i mnożniki: bez roli powrót do Strefy", async ({ page, context }) => {
  await zaloguj(context, "team1@samorzad.ue.wroc.pl");
  for (const adres of [PANEL, `${PANEL}/${ids.mosty.projektId}`, `${PANEL}/mnozniki`]) {
    await page.goto(adres);
    await expect(page).toHaveURL(/\/pl\/strefa-dzialacza$/);
  }
});

test("superadmin zakłada projekt, a Team w pionie bez CZ dostaje ostrzeżenie w podglądzie", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN);
  const res = await page.goto(PANEL);
  expect(res?.headers()["cache-control"] ?? "").toMatch(/private|no-store/);
  await expect(page.getByRole("heading", { level: 1, name: "System motywacyjny" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Mosty Ekonomiczne" })).toBeVisible();

  const nowy = page.getByRole("form", { name: "Nowy projekt" });
  await nowy.getByLabel("Nazwa projektu").fill("Gala Testowa");
  await nowy.getByLabel("Skala").selectOption({ label: "Średnie" });
  await nowy.getByLabel("Miesiąc startu").fill("2026-12");
  await nowy.getByLabel("Miesiąc finałowy").fill("2027-02");
  await nowy.getByRole("button", { name: "Załóż projekt" }).click();
  await expect(page).toHaveURL(/\/system-motywacyjny\/[0-9a-f-]{36}$/);
  await expect(page.getByRole("heading", { level: 1, name: "Gala Testowa" })).toBeVisible();

  const sklad = sekcja(page, "Skład");
  const dodaj = sklad.getByRole("form", { name: "Dodaj osobę do składu" });
  async function dodajOsobe(email: string, imie: string, funkcja: string, pion = "") {
    await dodaj.getByLabel("Adres e-mail").fill(email);
    await dodaj.getByLabel("Imię i nazwisko").fill(imie);
    await dodaj.getByLabel("Funkcja").selectOption({ label: funkcja });
    await dodaj.getByLabel("Pion").fill(pion);
    await dodaj.getByLabel("Od miesiąca").selectOption({ label: "grudzień 2026" });
    await dodaj.getByRole("button", { name: "Dodaj osobę" }).click();
  }
  await dodajOsobe("zofia@samorzad.ue.wroc.pl", "Zofia Koordynatorska", "Koordynator");
  await expect(sklad.getByRole("row", { name: /Zofia Koordynatorska/ })).toBeVisible();
  await dodajOsobe("tomasz@samorzad.ue.wroc.pl", "Tomasz Sponsorski", "Członek Teamu", "Sponsoring");
  await expect(sklad.getByRole("row", { name: /Tomasz Sponsorski/ })).toContainText("Sponsoring");

  // Ta sama osoba w tym samym czasie drugi raz - odrzucone z wyjaśnieniem.
  await dodajOsobe("tomasz@samorzad.ue.wroc.pl", "Tomasz Sponsorski", "Członek Teamu", "Sponsoring");
  await expect(dodaj.getByRole("alert")).toContainText(/ma już w\stym czasie okres w\sskładzie/);
  await expect(sklad.getByRole("row", { name: /Tomasz Sponsorski/ })).toHaveCount(1);

  const macierz = sekcja(page, "Kto kogo ocenia");
  const tomasz = macierz.getByRole("article", { name: /Tomasz Sponsorski/ });
  await expect(tomasz).toContainText(/Nikt nie ocenia tej osoby - sprawdź pion i\sfunkcję\./);
  await expect(tomasz).toContainText("Zofia Koordynatorska");
  const zofia = macierz.getByRole("article", { name: /Zofia Koordynatorska/ });
  await expect(zofia).not.toContainText("Nikt nie ocenia");
  await expect(zofia).toContainText("Tomasz Sponsorski");
});

test("projektowiec liczy grudzień w Dniach Adaptacyjnych: KG ma 21,76", async ({ page, context, request }) => {
  await seed(request, { ocenyDniAdaptacyjne: true });
  await zaloguj(context, SUPERADMIN, PO_ZAMKNIECIU);
  await page.goto(PANEL);
  await page.getByRole("link", { name: "Dni Adaptacyjne" }).click();
  await expect(page).toHaveURL(new RegExp(`/system-motywacyjny/${ids.dniAdaptacyjne.projektId}$`));

  // Domyślnie miesiąc ostatniego okna (grudzień); przed liczeniem pusty stan z przyciskiem.
  const wyniki = sekcja(page, /^Wyniki/);
  await expect(wyniki).toContainText(/nie są jeszcze policzone/);
  await expect(sekcja(page, "Kto oddał oceny")).toContainText(/Formularze oddane: 6 z\s6/);
  await wyniki.getByRole("button", { name: "Przelicz miesiąc ponownie" }).click();

  const kg = wyniki.getByRole("row", { name: /Jan Koordynator/ });
  await expect(kg).toContainText("6,80");
  await expect(kg).toContainText("3,2");
  await expect(kg).toContainText("21,76");
  await expect(wyniki.getByRole("row", { name: /Karolina Wicekoordynatorka/ })).toContainText("24,00");
  await expect(wyniki.getByRole("list", { name: "Przeliczenia" })).toContainText(SUPERADMIN);

  // Pełny widok: przy ocenach widać, kto je wystawił.
  const szczegoly = szczegolyOsoby(page, "Jan Koordynator");
  await szczegoly.locator("summary").click();
  await expect(szczegoly).toContainText("Natalia Programowa");
  await expect(szczegoly).toContainText("Oskar Wiceprzewodniczący");
});

test("brak formularzy: kara i oceny zastępcze w tabeli", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN, PO_ZAMKNIECIU);
  await przeliczGrudzien(page, ids.mosty.projektId);
  const wyniki = sekcja(page, /^Wyniki/);
  await expect(wyniki.getByRole("row", { name: /Anna Koordynatorska/ })).toContainText("kara: brak ocen");
  const szczegoly = szczegolyOsoby(page, "Anna Koordynatorska");
  await szczegoly.locator("summary").click();
  await expect(szczegoly).toContainText("ocena zastępcza 5");
});

test("KG widzi oceny bez swojego wiersza, z autorami i bez liczb; inni dostają 404", async ({ page, context, request }) => {
  await seed(request, { ocenyDniAdaptacyjne: true });
  await zaloguj(context, SUPERADMIN, PO_ZAMKNIECIU);
  await przeliczGrudzien(page, ids.dniAdaptacyjne.projektId);

  await zaloguj(context, "da.kg@samorzad.ue.wroc.pl", PO_ZAMKNIECIU);
  await page.goto("/pl/strefa-dzialacza/oceny");
  await page.getByRole("link", { name: /Wyniki projektu Dni Adaptacyjne/ }).click();
  await expect(page).toHaveURL(new RegExp(`/oceny/${ids.dniAdaptacyjne.projektId}/wyniki`));
  const main = page.locator("main");
  // Od 15.12.2026: bez tabeli i liczb (średnia, mnożnik, wynik), za to z autorami ocen.
  await expect(main.getByRole("table")).toHaveCount(0);
  await expect(main).not.toContainText("24,00");
  await expect(szczegolyOsoby(page, "Jan Koordynator")).toHaveCount(0);
  await expect(szczegolyOsoby(page, "Oskar Wiceprzewodniczący")).toHaveCount(0);
  await expect(main).not.toContainText("21,76");
  await expect(main).not.toContainText("@samorzad.ue.wroc.pl");
  // Status oddania KG widzi dla wszystkich (bez ocen - samo „kto oddał”).
  const statusKg = sekcja(page, "Kto oddał oceny");
  await expect(statusKg).toContainText(/Formularze oddane: 6 z\s6/);
  await expect(statusKg.getByRole("listitem").filter({ hasText: "Natalia Programowa" })).toContainText("Oddane");
  const szczegoly = szczegolyOsoby(page, "Karolina Wicekoordynatorka");
  await szczegoly.locator("summary").click();
  await expect(szczegoly).toContainText("8");
  for (const oceniajacy of ["Łukasz Programowy", "Maria Logistyczna", "Natalia Programowa"]) {
    await expect(szczegoly).toContainText(oceniajacy);
  }

  // Wicekoordynator (od 14.12.2026) ma ten sam widok: KG widzi, siebie nie.
  await zaloguj(context, "da.wice@samorzad.ue.wroc.pl", PO_ZAMKNIECIU);
  await page.goto("/pl/strefa-dzialacza/oceny");
  await page.getByRole("link", { name: /Wyniki projektu Dni Adaptacyjne/ }).click();
  await expect(szczegolyOsoby(page, "Jan Koordynator")).toHaveCount(1);
  await expect(szczegolyOsoby(page, "Karolina Wicekoordynatorka")).toHaveCount(0);
  await expect(page.locator("main")).not.toContainText("21,76");
  await expect(page.locator("main")).not.toContainText("@samorzad.ue.wroc.pl");

  const adres = `/pl/strefa-dzialacza/oceny/${ids.dniAdaptacyjne.projektId}/wyniki`;
  for (const obcy of ["da.team1@samorzad.ue.wroc.pl", "kg@samorzad.ue.wroc.pl"]) {
    await zaloguj(context, obcy, PO_ZAMKNIECIU);
    const res = await page.goto(adres);
    expect(res?.status()).toBe(404);
  }

  // KG Mostów: miesiąc niepoliczony - spokojny komunikat zamiast tabeli.
  await page.goto(`/pl/strefa-dzialacza/oceny/${ids.mosty.projektId}/wyniki?m=2026-12`);
  await expect(page.getByText("Wyniki za ten miesiąc nie są jeszcze policzone.")).toBeVisible();

  // Link do wyników widzą tylko KG i Wicekoordynator.
  await zaloguj(context, "team1@samorzad.ue.wroc.pl", PO_ZAMKNIECIU);
  await page.goto("/pl/strefa-dzialacza/oceny");
  await expect(page.getByRole("link", { name: /Wyniki projektu/ })).toHaveCount(0);
});

test("wyniki dopiero po zamknięciu okna: w trakcie bez przeliczenia, a KG bez wyników", async ({ page, context, request }) => {
  // Wyniki za grudzień policzone po zamknięciu okna - potem zegar cofnięty do
  // 3 stycznia (okno trwa): mimo zapisanych wyników nic z nich nie wycieka.
  await seed(request, { ocenyDniAdaptacyjne: true });
  await zaloguj(context, SUPERADMIN, PO_ZAMKNIECIU);
  await przeliczGrudzien(page, ids.dniAdaptacyjne.projektId);

  await zaloguj(context, SUPERADMIN, W_OKNIE);
  await page.goto(`${PANEL}/${ids.dniAdaptacyjne.projektId}?m=2026-12`);
  const wyniki = sekcja(page, /^Wyniki/);
  await expect(wyniki).toContainText(/Wyniki policzą się po 5\sstycznia 2027, 23:59\./);
  await expect(wyniki.getByRole("button", { name: "Przelicz miesiąc ponownie" })).toHaveCount(0);

  await zaloguj(context, "da.kg@samorzad.ue.wroc.pl", W_OKNIE);
  const adres = `/pl/strefa-dzialacza/oceny/${ids.dniAdaptacyjne.projektId}/wyniki`;
  for (const url of [`${adres}?m=2026-12`, adres]) {
    await page.goto(url);
    await expect(page.getByText("Wyniki za ten miesiąc nie są jeszcze policzone.")).toBeVisible();
    await expect(page.locator("main").getByRole("table")).toHaveCount(0);
    await expect(page.locator("main")).not.toContainText("24,00");
  }
  // Grudnia nie ma do wyboru, dopóki jego okno trwa.
  await expect(page.getByRole("navigation", { name: "Miesiąc" }).getByRole("link", { name: "grudzień 2026" })).toHaveCount(0);
});

test("„Przypomnij teraz” tylko w trakcie okna; bez poczty uczciwy komunikat", async ({ page, context }) => {
  // Serwer testowy nie ma SM_APPS_SCRIPT_URL - żaden mail nie wychodzi.
  await zaloguj(context, SUPERADMIN, W_OKNIE);
  await page.goto(`${PANEL}/${ids.mosty.projektId}?m=2026-12`);
  const status = sekcja(page, "Kto oddał oceny");
  await status.getByRole("button", { name: "Przypomnij teraz" }).click();
  await expect(status.getByRole("alert")).toContainText("Poczta systemu ocen nie jest jeszcze włączona.");
  const wynik = await new AxeBuilder({ page }).include("main").analyze();
  expect(wynik.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
  await page.setViewportSize({ width: 375, height: 1000 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);

  await zaloguj(context, SUPERADMIN, PO_OKNIE);
  await page.goto(`${PANEL}/${ids.mosty.projektId}?m=2026-12`);
  await expect(sekcja(page, "Kto oddał oceny").getByRole("button", { name: "Przypomnij teraz" })).toHaveCount(0);
});

test("endpoint crona bez CRON_SECRET odrzuca każde wywołanie", async ({ request }) => {
  const warianty: Record<string, string>[] = [{}, { Authorization: "Bearer " }, { Authorization: "Bearer undefined" }];
  for (const headers of warianty) {
    const res = await request.get("/api/cron/sm", { headers });
    expect(res.status()).toBe(401);
    expect(res.headers()["cache-control"] ?? "").toMatch(/no-store/);
  }
});

test("pytania: dodanie, zmiana i usunięcie poza oknem; w oknie zablokowane", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN, PO_OKNIE);
  await page.goto(`${PANEL}/${ids.mosty.projektId}`);
  const pytaniaSekcja = sekcja(page, "Pytania");
  const nowe = pytaniaSekcja.getByRole("form", { name: "Nowe pytanie" });
  await nowe.getByLabel("Treść pytania").fill("Jak oceniasz komunikację w zespole?");
  await nowe.getByLabel("Rodzaj odpowiedzi").selectOption({ label: "Skala 0-10" });
  await nowe.getByLabel("Do kogo").selectOption({ label: "Pytanie na koniec (do wszystkich)" });
  await nowe.getByRole("button", { name: "Dodaj pytanie" }).click();
  const pytanie = pytaniaSekcja.getByRole("listitem").filter({ hasText: "Jak oceniasz komunikację w zespole?" });
  await expect(pytanie).toBeVisible();

  await pytanie.getByText("Zmień pytanie").click();
  await pytanie.getByLabel("Treść pytania").fill("Jak oceniasz komunikację w projekcie?");
  await pytanie.getByRole("button", { name: "Zapisz pytanie" }).click();
  const zmienione = pytaniaSekcja.getByRole("listitem").filter({ hasText: "Jak oceniasz komunikację w projekcie?" });
  await expect(zmienione).toBeVisible();

  await zmienione.getByRole("button", { name: "Usuń pytanie" }).click();
  await expect(pytaniaSekcja.getByText("Jak oceniasz komunikację w projekcie?")).toHaveCount(0);

  await zaloguj(context, SUPERADMIN, W_OKNIE);
  await page.reload();
  await expect(sekcja(page, "Pytania")).toContainText(/Trwa ocena za grudzień 2026/);
  await expect(sekcja(page, "Pytania").getByRole("form", { name: "Nowe pytanie" })).toHaveCount(0);
});

test("skład: zakończenie okresu osoby", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN, PO_OKNIE);
  await page.goto(`${PANEL}/${ids.mosty.projektId}`);
  const sklad = sekcja(page, "Skład");
  const hubert = sklad.getByRole("row", { name: /Hubert Teamowy/ });
  await expect(hubert).toContainText(/do końca projektu/);
  await hubert.getByLabel(/Ostatni miesiąc/).selectOption({ label: "grudzień 2026" });
  await hubert.getByRole("button", { name: /Zakończ okres/ }).click();
  await expect(hubert).toContainText(/listopad 2026 - grudzień 2026/);

  // Od stycznia Hubert nie jest już aktywny - znika z podglądu.
  await page.goto(`${PANEL}/${ids.mosty.projektId}?m=2027-01`);
  await expect(sekcja(page, "Kto kogo ocenia").getByRole("article", { name: /Hubert Teamowy/ })).toHaveCount(0);
});

test("mnożniki: zapis z przecinkiem i błąd przy zerze", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN);
  await page.goto(`${PANEL}/mnozniki`);
  await expect(page.getByRole("heading", { level: 1, name: "Mnożniki" })).toBeVisible();
  const wiersz = page.getByRole("form", { name: "Średnie - Koordynator" });
  await expect(wiersz.getByLabel("Zwykły miesiąc")).toHaveValue("1,6");
  await expect(wiersz.getByLabel("Miesiąc finałowy")).toHaveValue("3,2");

  // Ta sama wartość z przecinkiem - zapis bez zmiany liczb (inne testy liczą na 3,2;
  // seed nie przywraca tabeli mnożników).
  await wiersz.getByRole("button", { name: "Zapisz" }).click();
  await expect(wiersz.getByRole("status")).toContainText("Zapisano");

  await wiersz.getByLabel("Zwykły miesiąc").fill("0");
  await wiersz.getByRole("button", { name: "Zapisz" }).click();
  await expect(wiersz.getByRole("alert")).toContainText(/większą od zera/);
  await page.reload();
  await expect(page.getByRole("form", { name: "Średnie - Koordynator" }).getByLabel("Zwykły miesiąc")).toHaveValue("1,6");
});

test("wersja angielska panelu", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN);
  await page.goto("/en/strefa-dzialacza/system-motywacyjny");
  await expect(page.getByRole("heading", { level: 1, name: "Motivation system" })).toBeVisible();
});

for (const width of [1440, 375]) {
  test(`panel, mnożniki i wyniki KG bez naruszeń dostępności (${width}px)`, async ({ page, context, request }) => {
    await seed(request, { ocenyDniAdaptacyjne: true });
    await zaloguj(context, SUPERADMIN, PO_ZAMKNIECIU);
    await page.setViewportSize({ width, height: 1000 });
    await przeliczGrudzien(page, ids.dniAdaptacyjne.projektId);

    async function sprawdz() {
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      // Rozwinięte szczegóły też muszą przejść axe.
      for (const d of await page.locator("main details").all()) await d.evaluate((el) => el.setAttribute("open", ""));
      const wynik = await new AxeBuilder({ page }).include("main").analyze();
      expect(wynik.violations.map((v) => `${v.id}: ${v.nodes.length}`)).toEqual([]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1)).toBe(true);
    }

    await sprawdz();
    for (const adres of [PANEL, `${PANEL}/mnozniki`, `${PANEL}/${ids.mosty.projektId}`]) {
      await page.goto(adres);
      await sprawdz();
    }

    await zaloguj(context, "da.kg@samorzad.ue.wroc.pl", PO_ZAMKNIECIU);
    await page.goto(`/pl/strefa-dzialacza/oceny/${ids.dniAdaptacyjne.projektId}/wyniki`);
    await sprawdz();
  });
}

/* ── Runda testowa (14.12.2026) ────────────────────────────────────────── */

/** 14 grudnia 2026 - do prawdziwego okna za grudzień daleko, runda testowa ma sens. */
const GRUDZIEN_14 = "2026-12-14T11:00:00.000Z";

test("runda testowa: uruchomienie, formularz, zamknięcie z wynikami i usunięcie", async ({ page, context }) => {
  await zaloguj(context, SUPERADMIN, GRUDZIEN_14);
  await page.goto(`${PANEL}/${ids.mosty.projektId}`);
  let runda = sekcja(page, "Runda testowa");
  await runda.getByRole("button", { name: "Uruchom rundę testową za grudzień 2026" }).click();
  await expect(runda.getByText("Runda testowa za grudzień 2026 trwa.")).toBeVisible();

  // Oceniający widzi rundę w Strefie i oddaje formularz (uzasadnienia obowiązkowe).
  await zaloguj(context, "team1@samorzad.ue.wroc.pl", GRUDZIEN_14);
  await page.goto("/pl/strefa-dzialacza/oceny");
  const pozycja = page.getByRole("listitem").filter({ hasText: "Mosty Ekonomiczne" });
  await expect(pozycja).toContainText("Runda testowa");
  await pozycja.getByRole("link", { name: "Mosty Ekonomiczne", exact: true }).click();
  for (const [imie, n] of [["Anna Koordynatorska", 8], ["Bartosz Wicekoordynator", 7], ["Celina Logistyczna", 9]] as const) {
    await ocen(page, imie, n);
    await osoba(page, imie).getByLabel(/Uzasadnienie/).fill("Uzasadnienie oceny z rundy testowej.");
  }
  await page.getByRole("button", { name: "Wyślij oceny" }).click();
  await expect(page.getByRole("status").filter({ hasText: /Oceny oddane\./ })).toBeVisible();

  // Zamknięcie liczy wyniki rundy, usunięcie kasuje wszystko.
  await zaloguj(context, SUPERADMIN, GRUDZIEN_14);
  await page.goto(`${PANEL}/${ids.mosty.projektId}`);
  runda = sekcja(page, "Runda testowa");
  await runda.getByRole("button", { name: "Zamknij rundę i policz wyniki" }).click();
  await expect(sekcja(page, /^Wyniki/).getByRole("table")).toBeVisible();
  await expect(runda.getByText("Runda testowa za grudzień 2026 jest zamknięta, a jej wyniki są policzone.")).toBeVisible();

  await runda.getByRole("button", { name: "Usuń rundę testową" }).click();
  await runda.getByRole("button", { name: "Tak, usuń" }).click();
  await expect(runda.getByRole("button", { name: "Uruchom rundę testową za grudzień 2026" })).toBeVisible();
  await expect(sekcja(page, /^Wyniki/).getByRole("table")).toHaveCount(0);
});

test("runda testowa: superadmin ma ją także po okresie przejściowym", async ({ page, context }) => {
  // Projektowiec (rola projekty) - tylko do końca 2026: sprawdza to mozeRundeTestowa w runda-testowa.test.ts.
  await zaloguj(context, SUPERADMIN, PO_ZAMKNIECIU);
  await page.goto(`${PANEL}/${ids.mosty.projektId}`);
  await expect(sekcja(page, "Runda testowa")).toBeVisible();
});
