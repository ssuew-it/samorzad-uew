import { describe, expect, it } from "vitest";
import { POWOD_ODMOWY, trybTestowSmDla, wybierzBaze } from "./wybor-bazy";

const PROD = "postgres://user:pass@ep-prod.eu-central-1.aws.neon.tech/db";

describe("wybór bazy i tryb testów systemu motywacyjnego", () => {
  it("zmienne testowe bez DATABASE_URL: tryb testów na PGlite", () => {
    const env = { SM_PGLITE_DIR: "/tmp/sm", SM_TEST_SEED: "1" };
    expect(trybTestowSmDla(env)).toBe(true);
    expect(wybierzBaze(env)).toEqual({ rodzaj: "pglite", test: true });
  });

  it("zmienne testowe razem z DATABASE_URL: odmowa, nigdy tryb testów ani Neon", () => {
    const env = { SM_PGLITE_DIR: "/tmp/sm", SM_TEST_SEED: "1", DATABASE_URL: PROD };
    expect(trybTestowSmDla(env)).toBe(false);
    expect(wybierzBaze(env)).toEqual({ rodzaj: "odmowa", powod: POWOD_ODMOWY });
  });

  it("sam SM_TEST_SEED z DATABASE_URL (bez katalogu PGlite) też jest odmową", () => {
    expect(wybierzBaze({ SM_TEST_SEED: "1", DATABASE_URL: PROD }).rodzaj).toBe("odmowa");
  });

  it("samo DATABASE_URL: Neon, bez trybu testów", () => {
    const env = { DATABASE_URL: PROD };
    expect(trybTestowSmDla(env)).toBe(false);
    expect(wybierzBaze(env)).toEqual({ rodzaj: "neon" });
  });

  it("DATABASE_URL i katalog PGlite bez seeda: Neon (jak dotąd), bez trybu testów", () => {
    const env = { DATABASE_URL: PROD, SM_PGLITE_DIR: "/tmp/sm" };
    expect(trybTestowSmDla(env)).toBe(false);
    expect(wybierzBaze(env)).toEqual({ rodzaj: "neon" });
  });

  it("sam katalog PGlite (dev lokalnie): PGlite bez trybu testów", () => {
    const env = { SM_PGLITE_DIR: "/tmp/sm" };
    expect(trybTestowSmDla(env)).toBe(false);
    expect(wybierzBaze(env)).toEqual({ rodzaj: "pglite", test: false });
  });

  it("SM_TEST_SEED inny niż „1” nie włącza trybu testów", () => {
    expect(trybTestowSmDla({ SM_PGLITE_DIR: "/tmp/sm", SM_TEST_SEED: "true" })).toBe(false);
  });

  it("nic nie ustawione: brak bazy", () => {
    expect(wybierzBaze({})).toEqual({ rodzaj: "brak" });
  });
});
