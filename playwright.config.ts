import { defineConfig } from "@playwright/test";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const port = Number(process.env.PLAYWRIGHT_PORT ?? 3000);
const baseURL = `http://localhost:${port}`;

// Baza systemu motywacyjnego serwera testowego (PGlite w pliku). Każde
// uruchomienie zaczyna od pustego katalogu. Tylko w procesie głównym -
// procesy robocze Playwrighta (TEST_WORKER_INDEX) też wczytują ten plik,
// a skasowanie katalogu pod działającym serwerem zepsułoby bazę w trakcie.
const smPgliteDir = path.join(os.tmpdir(), "ssuew-sm-e2e");
if (process.env.TEST_WORKER_INDEX === undefined) {
  try {
    fs.rmSync(smPgliteDir, { recursive: true, force: true });
  } catch {
    // Katalog zajęty albo bez uprawnień - testy i tak czyszczą dane przez /api/sm/test-seed.
  }
}

export default defineConfig({
  testDir: "./tests",
  timeout: 60_000,
  fullyParallel: true,
  use: { baseURL },
  // Pełny zestaw w Chromium, a w Safari i Firefoksie obchód wszystkich podstron.
  projects: [
    { name: "chromium", testIgnore: /przegladarki\.spec/ },
    { name: "safari", testMatch: /przegladarki\.spec/, use: { browserName: "webkit", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true } },
    { name: "firefox", testMatch: /przegladarki\.spec/, use: { browserName: "firefox" } },
  ],
  webServer: {
    command: `node node_modules/next/dist/bin/next start --port ${port}`,
    // Serwis jest ZAMKNIĘTY DOMYŚLNIE (patrz src/proxy.ts). Bez tego serwer
    // testowy oddawałby stronę zamknięcia z kodem 503 i padłby każdy test —
    // sprawdzamy serwis, nie blokadę.
    //
    // AUTH_SECRET wyłącznie testowy (ten sam stoi w tests/account-menu.spec.ts):
    // pozwala testom podpisać prawdziwe ciasteczko sesji i obejrzeć Strefę
    // po zalogowaniu bez Google. Bez GOOGLE_CLIENT_ID logowanie nadal jest
    // „nieskonfigurowane”, więc reszta testów widzi stronę jak dotąd.
    //
    // SM_PGLITE_DIR + SM_TEST_SEED: baza systemu motywacyjnego w katalogu
    // tymczasowym, trasa /api/sm/test-seed i zegar z ciasteczka `sm-now`
    // (tylko w tym trybie - patrz src/lib/sm/db.ts).
    env: {
      AUTH_SECRET: "playwright-only-secret-0123456789abcdef",
      OPINIE: "1",
      SM_PGLITE_DIR: smPgliteDir,
      SM_TEST_SEED: "1",
    },
    url: `${baseURL}/pl`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
