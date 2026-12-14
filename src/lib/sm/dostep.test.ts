import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { czyKoordynatorProjektu, jestProjektowcem, SM_PROJEKTOWCY } from "./dostep";
import type { BazaTestowa } from "./testowa-baza";
import { nowaBazaTestowa } from "./testowa-baza";
import { wstawFixture, type FixtureIds } from "./fixture-testowa";
import { zakonczOkres } from "./repo-projekty";

// Patrz repo-oceny.test.ts - stabilny wzorzec: jedna baza PGlite na plik
// (beforeAll/afterAll), truncate + fixture przed każdym testem.
vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

describe("jestProjektowcem", () => {
  it("superadmin -> true, nawet bez roli projekty", () => {
    expect(jestProjektowcem({ isSuperadmin: true, roles: [] })).toBe(true);
  });

  it("rola projekty -> true", () => {
    expect(jestProjektowcem({ isSuperadmin: false, roles: [{ role: "projekty", until: null }] })).toBe(true);
  });

  it("rola zarzad (bez projekty) -> false", () => {
    expect(jestProjektowcem({ isSuperadmin: false, roles: [{ role: "zarzad", until: null }] })).toBe(false);
  });

  it("brak ról -> false", () => {
    expect(jestProjektowcem({ isSuperadmin: false, roles: [] })).toBe(false);
  });

  it("SM_PROJEKTOWCY to ['projekty']", () => {
    expect(SM_PROJEKTOWCY).toEqual(["projekty"]);
  });
});

describe("czyKoordynatorProjektu", () => {
  let db: BazaTestowa;
  let ids: FixtureIds;

  beforeAll(async () => {
    db = await nowaBazaTestowa();
  });

  afterAll(async () => {
    await db.close();
  });

  beforeEach(async () => {
    await db.query("truncate table sm_projekty cascade");
    ids = await wstawFixture(db);
  });

  it("KG aktywny w tym miesiącu -> true", async () => {
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "kg@samorzad.ue.wroc.pl", "2026-12")).toBe(true);
  });

  it("dopasowanie e-mail niezależne od wielkości liter", async () => {
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "KG@Samorzad.UE.wroc.PL", "2026-12")).toBe(true);
  });

  it("Wicekoordynator tego samego projektu -> true (od 14.12.2026)", async () => {
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "wice@samorzad.ue.wroc.pl", "2026-12")).toBe(true);
  });

  it("CZ i zewnętrzny (Wiceprzewodnicząca) tego samego projektu -> false", async () => {
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "cz.logistyka@samorzad.ue.wroc.pl", "2026-12")).toBe(false);
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "wiceprzewodniczaca@samorzad.ue.wroc.pl", "2026-12")).toBe(false);
  });

  it("KG innego projektu -> false", async () => {
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "da.kg@samorzad.ue.wroc.pl", "2026-12")).toBe(false);
  });

  it("nieznany e-mail -> false", async () => {
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "ktos-inny@samorzad.ue.wroc.pl", "2026-12")).toBe(false);
  });

  it("KG, ale miesiąc poza jego okresem (zakończony) -> false", async () => {
    await zakonczOkres(db, ids.mosty.kg, "2026-12");
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "kg@samorzad.ue.wroc.pl", "2027-01")).toBe(false);
    expect(await czyKoordynatorProjektu(db, ids.mosty.projektId, "kg@samorzad.ue.wroc.pl", "2026-12")).toBe(true);
  });

  it("nieznany projektId -> false", async () => {
    expect(await czyKoordynatorProjektu(db, "00000000-0000-0000-0000-000000000000", "kg@samorzad.ue.wroc.pl", "2026-12")).toBe(
      false,
    );
  });
});
