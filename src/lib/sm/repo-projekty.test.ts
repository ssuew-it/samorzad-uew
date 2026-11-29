import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "./testowa-baza";
import { wstawFixture, wstawOcenyDniAdaptacyjne, type FixtureIds } from "./fixture-testowa";
import {
  dodajCzlonka,
  listaProjektow,
  pytania,
  skladProjektu,
  usunCzlonka,
  usunProjekt,
  usunPytanie,
  zakonczOkres,
  zapiszPytanie,
  zapiszProjekt,
} from "./repo-projekty";
import { nowaBazaTestowa } from "./testowa-baza";

// PGlite (wasm Postgres) startuje wolniej niż typowy unit test, a `beforeAll`
// poniżej robi to tylko raz na plik - ale pod obciążeniem (cały `vitest run`,
// wiele plików *.test.ts z własną instancją PGlite naraz) domyślne 5 s potrafi
// nie wystarczyć. Patrz też `migracje.test.ts`.
vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

let db: BazaTestowa;
let ids: FixtureIds;

beforeAll(async () => {
  db = await nowaBazaTestowa();
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  // Jedna zmigrowana baza na cały plik (szybsze niż nowa instancja PGlite na
  // każdy test) - `sm_projekty` kaskaduje do każdej tabeli, która się do niej
  // odwołuje (czlonkowie, pytania, formularze, oceny, odpowiedzi, wyniki,
  // przeliczenia, wysyłki), więc jedno `truncate ... cascade` czyści fixture
  // poprzedniego testu. `sm_mnozniki` i `sm_migracje` zostają nietknięte.
  await db.query("truncate table sm_projekty cascade");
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

  it("czlonekId z innego projektu -> zly_czlonek, nic nie zapisane", async () => {
    const now = new Date("2027-01-10T10:00:00+01:00");

    const wynik = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: ids.dniAdaptacyjne.kg, tresc: "Pytanie z cudzym czlonekId", typ: "tekst", kolejnosc: 1 },
      now,
    );

    expect(wynik).toEqual({ ok: false, blad: "zly_czlonek" });
    expect(await pytania(db, ids.mosty.projektId)).toHaveLength(0);
  });

  it("update z id pytania z innego projektu nic nie zmienia (projekt_id w WHERE)", async () => {
    const now = new Date("2027-01-10T10:00:00+01:00");

    const wMostach = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: null, tresc: "Pytanie Mostów", typ: "tekst", kolejnosc: 1 },
      now,
    );
    expect(wMostach.ok).toBe(true);
    if (!wMostach.ok) return;

    // Próba "aktualizacji" pytania Mostów, ale podana jako projekt Dni Adaptacyjnych.
    await zapiszPytanie(
      db,
      ids.dniAdaptacyjne.projektId,
      { id: wMostach.id, czlonekId: null, tresc: "PODMIANA", typ: "tekst", kolejnosc: 1 },
      now,
    );

    const lista = await pytania(db, ids.mosty.projektId);
    expect(lista.find((p) => p.id === wMostach.id)?.tresc).toBe("Pytanie Mostów");
  });
});

describe("dodajCzlonka", () => {
  it("nakładający się okres dla tego samego e-maila (bez do_miesiaca) -> nakladajace_okresy, nic nie zapisane", async () => {
    const przed = await skladProjektu(db, ids.mosty.projektId);

    // kg@... jest już w składzie od 2026-11 bez końca - każdy nowy okres dla
    // tego e-maila nakłada się, bo "bez końca" obejmuje każdą przyszłą datę.
    const wynik = await dodajCzlonka(db, ids.mosty.projektId, {
      email: "KG@Samorzad.UE.wroc.PL",
      imieNazwisko: "Anna Koordynatorska (drugi okres)",
      funkcja: "wice",
      pion: null,
      odMiesiaca: "2027-02",
      doMiesiaca: null,
    });

    expect(wynik).toEqual({ ok: false, blad: "nakladajace_okresy" });
    expect(await skladProjektu(db, ids.mosty.projektId)).toHaveLength(przed.length);
  });

  it("nakładające się okresy z konkretnymi datami (do_miesiaca obu stron) -> nakladajace_okresy", async () => {
    const zakonczenie = await zakonczOkres(db, ids.mosty.kg, "2027-03");
    expect(zakonczenie).toEqual({ ok: true });

    // Istniejący okres kg: 2026-11 do 2027-03. Nowy: 2027-01 do 2027-06 - nakłada się.
    const wynik = await dodajCzlonka(db, ids.mosty.projektId, {
      email: "kg@samorzad.ue.wroc.pl",
      imieNazwisko: "Anna Koordynatorska (drugi okres)",
      funkcja: "wice",
      pion: null,
      odMiesiaca: "2027-01",
      doMiesiaca: "2027-06",
    });

    expect(wynik).toEqual({ ok: false, blad: "nakladajace_okresy" });
  });

  it("sąsiadujące (niepokrywające się) okresy dla tego samego e-maila -> ok", async () => {
    const zakonczenie = await zakonczOkres(db, ids.mosty.kg, "2027-01");
    expect(zakonczenie).toEqual({ ok: true });

    // Stary okres kończy się 2027-01, nowy zaczyna się 2027-02 - brak nakładania.
    const wynik = await dodajCzlonka(db, ids.mosty.projektId, {
      email: "kg@samorzad.ue.wroc.pl",
      imieNazwisko: "Anna Koordynatorska (drugi okres)",
      funkcja: "wice",
      pion: null,
      odMiesiaca: "2027-02",
      doMiesiaca: null,
    });

    expect(wynik.ok).toBe(true);
    expect(await skladProjektu(db, ids.mosty.projektId)).toHaveLength(10);
  });

  it("ten sam e-mail w INNYM projekcie nie nakłada się (sprawdzenie jest per projekt)", async () => {
    const wynik = await dodajCzlonka(db, ids.dniAdaptacyjne.projektId, {
      email: "kg@samorzad.ue.wroc.pl",
      imieNazwisko: "Anna Koordynatorska (inny projekt)",
      funkcja: "zewnetrzny",
      pion: null,
      odMiesiaca: "2026-10",
      doMiesiaca: null,
    });

    expect(wynik.ok).toBe(true);
  });

  it("inny e-mail w tym samym okresie -> ok (sprawdzenie jest per e-mail)", async () => {
    const wynik = await dodajCzlonka(db, ids.mosty.projektId, {
      email: "nowa.osoba@samorzad.ue.wroc.pl",
      imieNazwisko: "Nowa Osoba",
      funkcja: "team",
      pion: "Logistyka",
      odMiesiaca: "2026-11",
      doMiesiaca: null,
    });

    expect(wynik.ok).toBe(true);
  });
});

describe("zakonczOkres", () => {
  it("nieznany czlonekId -> nie_znaleziono", async () => {
    const wynik = await zakonczOkres(db, "00000000-0000-0000-0000-000000000000", "2026-12");
    expect(wynik).toEqual({ ok: false, blad: "nie_znaleziono" });
  });

  it("doMiesiaca wcześniejszy niż odMiesiaca danej osoby -> zly_zakres, nic nie zmienione", async () => {
    // kg@... ma odMiesiaca "2026-11" w fixture.
    const wynik = await zakonczOkres(db, ids.mosty.kg, "2026-10");
    expect(wynik).toEqual({ ok: false, blad: "zly_zakres" });

    const sklad = await skladProjektu(db, ids.mosty.projektId);
    expect(sklad.find((c) => c.id === ids.mosty.kg)?.doMiesiaca).toBeNull();
  });

  it("doMiesiaca równy odMiesiaca jest poprawny (okres jednomiesięczny)", async () => {
    const wynik = await zakonczOkres(db, ids.mosty.kg, "2026-11");
    expect(wynik).toEqual({ ok: true });

    const sklad = await skladProjektu(db, ids.mosty.projektId);
    expect(sklad.find((c) => c.id === ids.mosty.kg)?.doMiesiaca).toBe("2026-11");
  });

  it("poprawny zakres kończy okres", async () => {
    const wynik = await zakonczOkres(db, ids.mosty.kg, "2026-12");
    expect(wynik).toEqual({ ok: true });

    const sklad = await skladProjektu(db, ids.mosty.projektId);
    expect(sklad.find((c) => c.id === ids.mosty.kg)?.doMiesiaca).toBe("2026-12");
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

describe("usunCzlonka", () => {
  it("usuwa wpis osoby, która nie ma jeszcze żadnych ocen", async () => {
    const dodanie = await dodajCzlonka(db, ids.mosty.projektId, {
      email: "pomylka@samorzad.ue.wroc.pl",
      imieNazwisko: "Pomyłkowa Osoba",
      funkcja: "team",
      pion: "Logistyka",
      odMiesiaca: "2026-12",
      doMiesiaca: null,
    });
    if (!dodanie.ok) throw new Error("fixture");
    expect(await usunCzlonka(db, dodanie.id)).toEqual({ ok: true });
    const sklad = await skladProjektu(db, ids.mosty.projektId);
    expect(sklad.some((c) => c.id === dodanie.id)).toBe(false);
  });

  it("odmawia, gdy osoba ma oceny - historia zostaje, zostaje zakończenie okresu", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    expect(await usunCzlonka(db, ids.dniAdaptacyjne.kg)).toEqual({ ok: false, blad: "ma_oceny" });
    expect(await usunCzlonka(db, ids.dniAdaptacyjne.team1)).toEqual({ ok: false, blad: "ma_oceny" });
    const sklad = await skladProjektu(db, ids.dniAdaptacyjne.projektId);
    expect(sklad.some((c) => c.id === ids.dniAdaptacyjne.kg)).toBe(true);
  });

  it("nieznany wpis -> nie_znaleziono", async () => {
    expect(await usunCzlonka(db, "00000000-0000-4000-8000-000000000000")).toEqual({ ok: false, blad: "nie_znaleziono" });
  });
});

describe("usunCzlonka z ocenami i usunProjekt", () => {
  it("po potwierdzeniu usuwa osobę razem z jej ocenami i wyróżnieniami", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    expect(await usunCzlonka(db, ids.dniAdaptacyjne.team1, { zOcenami: true })).toEqual({ ok: true });
    const sklad = await skladProjektu(db, ids.dniAdaptacyjne.projektId);
    expect(sklad.some((c) => c.id === ids.dniAdaptacyjne.team1)).toBe(false);
    const [{ ile }] = await db.query<{ ile: number }>(
      "select count(*)::int as ile from sm_oceny where oceniany_id = $1",
      [ids.dniAdaptacyjne.team1],
    );
    expect(ile).toBe(0);
  });

  it("usuwa projekt ze wszystkim, co do niego należy", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    expect(await usunProjekt(db, ids.dniAdaptacyjne.projektId)).toEqual({ ok: true });
    const projekty = await listaProjektow(db);
    expect(projekty.some((p) => p.id === ids.dniAdaptacyjne.projektId)).toBe(false);
    const [{ ile }] = await db.query<{ ile: number }>(
      "select count(*)::int as ile from sm_czlonkowie where projekt_id = $1",
      [ids.dniAdaptacyjne.projektId],
    );
    expect(ile).toBe(0);
    expect(await usunProjekt(db, ids.dniAdaptacyjne.projektId)).toEqual({ ok: false, blad: "nie_znaleziono" });
  });
});
