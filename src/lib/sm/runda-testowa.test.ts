import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "./testowa-baza";
import { wstawFixture, type FixtureIds } from "./fixture-testowa";
import { oknoProjektu, rundaTestowa, wynikiDostepneProjektu } from "./okno-projektu";
import { formularzDla, projektyDoOceny, zapiszFormularz } from "./repo-oceny";
import { wynikiPelne } from "./repo-wyniki";
import { mozeRundeTestowa, uruchomRunde, usunRunde, wyczyscRundyPrzedOknem, zamknijRunde } from "./runda-testowa";
import { nowaBazaTestowa } from "./testowa-baza";

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

let db: BazaTestowa;
let ids: FixtureIds;

// 14 grudnia 2026 - prawdziwe okno za grudzień otworzy się dopiero 1 stycznia.
const GRUDZIEN = new Date("2026-12-14T12:00:00+01:00");
const PROJEKTOWIEC = "projektowiec@samorzad.ue.wroc.pl";
const UZASADNIENIE = "Rzetelnie pilnował swoich zadań w projekcie.";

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

/** Team1 Mostów ocenia KG, Wice i swojego CZ. */
function ocenyTeam1() {
  return {
    oceny: [ids.mosty.kg, ids.mosty.wice, ids.mosty.czLogistyka].map((id) => ({ ocenianyId: id, ocena: 8, uzasadnienie: UZASADNIENIE })),
    wyroznienieId: null,
    komentarz: "",
    odpowiedzi: [],
  };
}

describe("runda testowa", () => {
  it("bez rundy okno projektu to kalendarz: 14 grudnia zamknięte (za listopad)", async () => {
    const okno = await oknoProjektu(db, ids.mosty.projektId, GRUDZIEN);
    expect(okno).toMatchObject({ miesiac: "2026-11", otwarte: false, testowa: false });
  });

  it("uruchomiona runda otwiera okno za bieżący miesiąc i formularz przyjmuje oceny", async () => {
    expect(await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN)).toEqual({ ok: true, miesiac: "2026-12" });

    const okno = await oknoProjektu(db, ids.mosty.projektId, GRUDZIEN);
    expect(okno).toEqual({ miesiac: "2026-12", otwarte: true, testowa: true, zamkniecie: null });

    const widok = await formularzDla(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", GRUDZIEN);
    expect(widok).toMatchObject({ miesiac: "2026-12", otwarte: true, testowa: true, zamkniecie: null });

    expect(await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", ocenyTeam1(), GRUDZIEN)).toEqual({ ok: true });

    const lista = await projektyDoOceny(db, "team1@samorzad.ue.wroc.pl", GRUDZIEN);
    const mosty = lista.find((l) => l.projekt.id === ids.mosty.projektId);
    expect(mosty).toMatchObject({ oddano: true, okno: { testowa: true, otwarte: true } });
    // Projekt bez rundy zostaje przy kalendarzu.
    const da = lista.find((l) => l.projekt.id === ids.dniAdaptacyjne.projektId);
    expect(da?.okno.testowa ?? false).toBe(false);
  });

  it("druga runda w tym samym projekcie -> juz_trwa", async () => {
    await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN);
    expect(await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN)).toEqual({ ok: false, blad: "juz_trwa" });
  });

  it("zamknięcie liczy wyniki; wcześniej wyniki rundy niedostępne", async () => {
    await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN);
    await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", ocenyTeam1(), GRUDZIEN);
    expect(await wynikiDostepneProjektu(db, ids.mosty.projektId, "2026-12", GRUDZIEN)).toBe(false);

    expect(await zamknijRunde(db, ids.mosty.projektId, PROJEKTOWIEC)).toEqual({ ok: true, miesiac: "2026-12" });
    expect(await wynikiDostepneProjektu(db, ids.mosty.projektId, "2026-12", GRUDZIEN)).toBe(true);
    expect((await oknoProjektu(db, ids.mosty.projektId, GRUDZIEN)).otwarte).toBe(false);

    const wyniki = await wynikiPelne(db, ids.mosty.projektId, "2026-12");
    expect(wyniki?.wiersze.length).toBeGreaterThan(0);
    expect(wyniki?.przeliczenia.map((p) => p.kto)).toEqual([`${PROJEKTOWIEC} (runda testowa)`]);

    // Po zamknięciu formularz nie przyjmuje już ocen.
    expect(await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", ocenyTeam1(), GRUDZIEN)).toEqual({ ok: false, blad: "zamkniete" });
    expect(await zamknijRunde(db, ids.mosty.projektId, PROJEKTOWIEC)).toEqual({ ok: false, blad: "zamknieta" });
  });

  it("usunięcie kasuje rundę, formularze, wyniki i historię za jej miesiąc", async () => {
    await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN);
    await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", ocenyTeam1(), GRUDZIEN);
    await zamknijRunde(db, ids.mosty.projektId, PROJEKTOWIEC);

    expect(await usunRunde(db, ids.mosty.projektId)).toEqual({ ok: true });
    expect(await rundaTestowa(db, ids.mosty.projektId)).toBeNull();
    for (const tabela of ["sm_formularze", "sm_wyniki", "sm_przeliczenia"]) {
      const [w] = await db.query<{ n: number | string }>(`select count(*) as n from ${tabela} where projekt_id = $1 and miesiac = '2026-12'`, [
        ids.mosty.projektId,
      ]);
      expect(Number(w.n), tabela).toBe(0);
    }
    expect(await usunRunde(db, ids.mosty.projektId)).toEqual({ ok: false, blad: "brak_rundy" });
  });

  it("nie rusza, gdy za ten miesiąc są już prawdziwe formularze", async () => {
    // Prawdziwe okno za grudzień (3 stycznia) - formularz zapisany zwykłą drogą.
    await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", ocenyTeam1(), new Date("2027-01-03T10:00:00+01:00"));
    expect(await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN)).toEqual({ ok: false, blad: "sa_dane" });
  });

  it("cron przed prawdziwym oknem usuwa rundy tylko za ten miesiąc", async () => {
    await uruchomRunde(db, ids.mosty.projektId, PROJEKTOWIEC, GRUDZIEN);
    expect(await wyczyscRundyPrzedOknem(db, "2026-11")).toEqual([]);
    expect(await rundaTestowa(db, ids.mosty.projektId)).not.toBeNull();
    expect(await wyczyscRundyPrzedOknem(db, "2026-12")).toEqual([ids.mosty.projektId]);
    expect(await rundaTestowa(db, ids.mosty.projektId)).toBeNull();
  });
});

describe("mozeRundeTestowa", () => {
  it("do końca 2026 projektowiec, od 1 stycznia 2027 tylko superadmin", () => {
    expect(mozeRundeTestowa({ isSuperadmin: false }, GRUDZIEN)).toBe(true);
    expect(mozeRundeTestowa({ isSuperadmin: false }, new Date("2026-12-31T23:30:00+01:00"))).toBe(true);
    expect(mozeRundeTestowa({ isSuperadmin: false }, new Date("2027-01-01T00:00:00+01:00"))).toBe(false);
    expect(mozeRundeTestowa({ isSuperadmin: true }, new Date("2027-06-01T12:00:00+02:00"))).toBe(true);
  });
});
