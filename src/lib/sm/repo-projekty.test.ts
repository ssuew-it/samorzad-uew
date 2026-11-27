import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db";
import { wstawFixture, type FixtureIds } from "./fixture-testowa";
import { listaProjektow, pytania, skladProjektu, usunPytanie, zapiszPytanie, zapiszProjekt } from "./repo-projekty";
import { nowaBazaTestowa } from "./testowa-baza";

let db: Db;
let ids: FixtureIds;

beforeEach(async () => {
  db = await nowaBazaTestowa();
  ids = await wstawFixture(db);
});

describe("listaProjektow / skladProjektu", () => {
  it("listaProjektow zwraca oba projekty fixture", async () => {
    const lista = await listaProjektow(db);
    expect(lista.map((p) => p.nazwa).sort()).toEqual(["Dni Adaptacyjne", "Mosty Ekonomiczne"]);
  });

  it("skladProjektu zwraca wszystkich 9 członków Mostów Ekonomicznych", async () => {
    const sklad = await skladProjektu(db, ids.mosty.projektId);
    expect(sklad).toHaveLength(9);
  });
});

describe("zapiszProjekt", () => {
  it("drugie wywołanie z id aktualizuje istniejący projekt, nie tworzy nowego", async () => {
    const przed = await listaProjektow(db);
    const mosty = przed.find((p) => p.id === ids.mosty.projektId);
    expect(mosty).toBeDefined();
    if (!mosty) return;

    await zapiszProjekt(db, { ...mosty, nazwa: "Mosty Ekonomiczne 2.0" }, "projektowiec@samorzad.ue.wroc.pl");

    const po = await listaProjektow(db);
    expect(po).toHaveLength(2);
    expect(po.find((p) => p.id === ids.mosty.projektId)?.nazwa).toBe("Mosty Ekonomiczne 2.0");
  });
});

describe("zapiszPytanie", () => {
  it("w otwartym oknie dla miesiąca, w którym projekt trwa, zwraca okno_otwarte i nic nie zapisuje", async () => {
    // 3 stycznia 2027 - okno ocen za grudzień 2026 (1-5 stycznia) jest otwarte,
    // a grudzień 2026 to jeden z miesięcy trwania Mostów (listopad 2026 - marzec 2027).
    const now = new Date("2027-01-03T10:00:00+01:00");

    const wynik = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: null, tresc: "Co się udało w tym miesiącu?", typ: "tekst", kolejnosc: 1 },
      now,
    );

    expect(wynik).toEqual({ ok: false, blad: "okno_otwarte" });
    expect(await pytania(db, ids.mosty.projektId)).toHaveLength(0);
  });

  it("10 stycznia (okno już zamknięte) zapis przechodzi", async () => {
    const now = new Date("2027-01-10T10:00:00+01:00");

    const wynik = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: null, tresc: "Co się udało w tym miesiącu?", typ: "tekst", kolejnosc: 1 },
      now,
    );

    expect(wynik.ok).toBe(true);
    const lista = await pytania(db, ids.mosty.projektId);
    expect(lista).toHaveLength(1);
    expect(lista[0]).toMatchObject({ tresc: "Co się udało w tym miesiącu?", typ: "tekst", kolejnosc: 1 });
  });

  it("pytanie do konkretnej osoby zapisuje czlonekId", async () => {
    const now = new Date("2027-01-10T10:00:00+01:00");

    const wynik = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: ids.mosty.kg, tresc: "Co poszło dobrze u KG?", typ: "skala", kolejnosc: 2 },
      now,
    );
    expect(wynik.ok).toBe(true);

    const lista = await pytania(db, ids.mosty.projektId);
    expect(lista.find((p) => p.tresc === "Co poszło dobrze u KG?")?.czlonekId).toBe(ids.mosty.kg);
  });
});

describe("usunPytanie", () => {
  it("usuwa pytanie, gdy okno jest zamknięte", async () => {
    const poZamknieciu = new Date("2027-01-10T10:00:00+01:00");

    const dodane = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: null, tresc: "Pytanie do usunięcia", typ: "tekst", kolejnosc: 1 },
      poZamknieciu,
    );
    expect(dodane.ok).toBe(true);
    if (!dodane.ok) return;

    const wynik = await usunPytanie(db, dodane.id, poZamknieciu);
    expect(wynik).toEqual({ ok: true });
    expect(await pytania(db, ids.mosty.projektId)).toHaveLength(0);
  });

  it("nie usuwa, gdy okno projektu jest otwarte", async () => {
    const poZamknieciu = new Date("2027-01-10T10:00:00+01:00");
    const wOknie = new Date("2027-01-03T10:00:00+01:00");

    const dodane = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: null, tresc: "Pytanie", typ: "tekst", kolejnosc: 1 },
      poZamknieciu,
    );
    expect(dodane.ok).toBe(true);
    if (!dodane.ok) return;

    const wynik = await usunPytanie(db, dodane.id, wOknie);
    expect(wynik).toEqual({ ok: false });
    expect(await pytania(db, ids.mosty.projektId)).toHaveLength(1);
  });
});
