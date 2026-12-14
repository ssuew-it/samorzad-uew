import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "./testowa-baza";
import { wstawFixture, type FixtureIds } from "./fixture-testowa";
import { formularzDla, projektyDoOceny, statusOddania, zapiszFormularz, type ZgloszenieOcen } from "./repo-oceny";
import { usunPytanie, zapiszPytanie } from "./repo-projekty";
import { nowaBazaTestowa } from "./testowa-baza";

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

let db: BazaTestowa;
let ids: FixtureIds;

// 3 stycznia 2027 - okno ocen za grudzień 2026 (1-5 stycznia) jest otwarte.
const OTWARTE = new Date("2027-01-03T10:00:00+01:00");
// 6 stycznia 2027 - okno już zamknięte.
const ZAMKNIETE = new Date("2027-01-06T10:00:00+01:00");
// 10 stycznia 2027 - okno zamknięte, ale "zbyt późno" też na okno GRUDNIA
// (to samo co ZAMKNIETE z punktu widzenia biezaceOkno - zostawione nazwane
// osobno tam, gdzie chodzi konkretnie o "poza oknem, więc można zmieniać pytania").
const POZA_OKNEM = new Date("2027-01-10T10:00:00+01:00");

function zgloszenieZaTeam1(oceny: ZgloszenieOcen["oceny"], nadpisania: Partial<ZgloszenieOcen> = {}): ZgloszenieOcen {
  return { oceny, wyroznienieId: null, komentarz: "", odpowiedzi: [], ...nadpisania };
}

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

describe("formularzDla", () => {
  it("dla Team „Logistyka” zwraca dokładnie KG, Wice i CZ „Logistyka”", async () => {
    const widok = await formularzDla(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", OTWARTE);

    expect(widok).not.toBeNull();
    expect(widok?.oceniani.map((o) => o.id).sort()).toEqual(
      [ids.mosty.kg, ids.mosty.wice, ids.mosty.czLogistyka].sort(),
    );
    expect(widok?.miesiac).toBe("2026-12");
    expect(widok?.otwarte).toBe(true);
  });

  it("dopasowanie adresu e-mail jest niezależne od wielkości liter", async () => {
    const widok = await formularzDla(db, ids.mosty.projektId, "TEAM1@Samorzad.UE.wroc.PL", OTWARTE);
    expect(widok).not.toBeNull();
    expect(widok?.ja.id).toBe(ids.mosty.team1);
  });

  it("zwraca null dla osoby, która nie jest aktywna w tym projekcie", async () => {
    const widok = await formularzDla(db, ids.mosty.projektId, "ktos-inny@samorzad.ue.wroc.pl", OTWARTE);
    expect(widok).toBeNull();
  });

  it("działa też poza oknem - otwarte=false, miesiąc to ostatnie okno", async () => {
    const widok = await formularzDla(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", ZAMKNIETE);
    expect(widok).not.toBeNull();
    expect(widok?.otwarte).toBe(false);
    expect(widok?.miesiac).toBe("2026-12");
  });
});

describe("zapiszFormularz", () => {
  function pelnaListaTeam1(): ZgloszenieOcen["oceny"] {
    return [
      { ocenianyId: ids.mosty.kg, ocena: 8, uzasadnienie: "dobra robota" },
      { ocenianyId: ids.mosty.wice, ocena: 7, uzasadnienie: "" },
      { ocenianyId: ids.mosty.czLogistyka, ocena: 9, uzasadnienie: "" },
    ];
  }

  it("po zamknięciu okna zwraca zamkniete i nic nie zapisuje", async () => {
    const wynik = await zapiszFormularz(
      db,
      ids.mosty.projektId,
      "team1@samorzad.ue.wroc.pl",
      zgloszenieZaTeam1(pelnaListaTeam1()),
      ZAMKNIETE,
    );

    expect(wynik).toEqual({ ok: false, blad: "zamkniete" });
    expect(await db.query("select * from sm_formularze")).toHaveLength(0);
  });

  it("ocena osoby spoza listy (team2 nie jest na liście team1) -> zla_lista, nic nie zapisane", async () => {
    const oceny: ZgloszenieOcen["oceny"] = [
      { ocenianyId: ids.mosty.kg, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.team2, ocena: 8, uzasadnienie: "" },
    ];

    const wynik = await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(oceny), OTWARTE);

    expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
    expect(await db.query("select * from sm_formularze")).toHaveLength(0);
  });

  it("ocena samego siebie -> zla_lista", async () => {
    const oceny: ZgloszenieOcen["oceny"] = [
      { ocenianyId: ids.mosty.team1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.czLogistyka, ocena: 8, uzasadnienie: "" },
    ];

    const wynik = await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(oceny), OTWARTE);

    expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
    expect(await db.query("select * from sm_formularze")).toHaveLength(0);
  });

  it("ocena 11 -> zla_ocena", async () => {
    const oceny = pelnaListaTeam1();
    oceny[0] = { ...oceny[0], ocena: 11 };

    const wynik = await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(oceny), OTWARTE);

    expect(wynik).toEqual({ ok: false, blad: "zla_ocena" });
    expect(await db.query("select * from sm_formularze")).toHaveLength(0);
  });

  it("ocena 7.5 -> zla_ocena", async () => {
    const oceny = pelnaListaTeam1();
    oceny[0] = { ...oceny[0], ocena: 7.5 };

    const wynik = await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(oceny), OTWARTE);

    expect(wynik).toEqual({ ok: false, blad: "zla_ocena" });
  });

  it("brak oceny dla osoby z listy -> zla_lista, nic nie zapisane", async () => {
    const oceny = pelnaListaTeam1().slice(0, 2); // brakuje CZ Logistyka

    const wynik = await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(oceny), OTWARTE);

    expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
    expect(await db.query("select * from sm_formularze")).toHaveLength(0);
  });

  it("wyróżnienie spoza listy ocenianych -> zla_lista", async () => {
    const wynik = await zapiszFormularz(
      db,
      ids.mosty.projektId,
      "team1@samorzad.ue.wroc.pl",
      zgloszenieZaTeam1(pelnaListaTeam1(), { wyroznienieId: ids.mosty.team2 }),
      OTWARTE,
    );

    expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
    expect(await db.query("select * from sm_formularze")).toHaveLength(0);
  });

  it("wyróżnienie osoby z listy ocenianych przechodzi", async () => {
    const wynik = await zapiszFormularz(
      db,
      ids.mosty.projektId,
      "team1@samorzad.ue.wroc.pl",
      zgloszenieZaTeam1(pelnaListaTeam1(), { wyroznienieId: ids.mosty.kg }),
      OTWARTE,
    );

    expect(wynik).toEqual({ ok: true });
  });

  it("dwukrotny zapis -> jeden wiersz w sm_formularze, oceny z drugiego zapisu", async () => {
    await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(pelnaListaTeam1()), OTWARTE);

    const drugiRaz: ZgloszenieOcen["oceny"] = [
      { ocenianyId: ids.mosty.kg, ocena: 5, uzasadnienie: "poprawka" },
      { ocenianyId: ids.mosty.wice, ocena: 6, uzasadnienie: "" },
      { ocenianyId: ids.mosty.czLogistyka, ocena: 10, uzasadnienie: "" },
    ];
    const wynik = await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1(drugiRaz), OTWARTE);

    expect(wynik).toEqual({ ok: true });

    const formularze = await db.query("select * from sm_formularze");
    expect(formularze).toHaveLength(1);

    const widok = await formularzDla(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", OTWARTE);
    expect(widok?.zapisane?.oceny[ids.mosty.kg]).toEqual({ ocena: 5, uzasadnienie: "poprawka" });
    expect(widok?.zapisane?.oceny[ids.mosty.czLogistyka]).toEqual({ ocena: 10, uzasadnienie: "" });
  });

  it("osoba, która nie ocenia w tym projekcie w tym miesiącu -> nie_oceniasz", async () => {
    const wynik = await zapiszFormularz(
      db,
      ids.mosty.projektId,
      "ktos-inny@samorzad.ue.wroc.pl",
      zgloszenieZaTeam1(pelnaListaTeam1()),
      OTWARTE,
    );

    expect(wynik).toEqual({ ok: false, blad: "nie_oceniasz" });
  });

  describe("odpowiedzi sondażowe", () => {
    // Projektowiec dopisuje pytanie o team2 (team1 nie ocenia team2) i pytanie
    // "skala" o KG (team1 ocenia KG - jest na jego liście).
    async function dodajPytania() {
      const oPytanieTeam2 = await zapiszPytanie(
        db,
        ids.mosty.projektId,
        { czlonekId: ids.mosty.team2, tresc: "Jak ocenisz team2?", typ: "tekst", kolejnosc: 1 },
        POZA_OKNEM,
      );
      const oPytanieKG = await zapiszPytanie(
        db,
        ids.mosty.projektId,
        { czlonekId: ids.mosty.kg, tresc: "Oceń KG w skali 0-10", typ: "skala", kolejnosc: 2 },
        POZA_OKNEM,
      );
      const oPytanieKoncowe = await zapiszPytanie(
        db,
        ids.mosty.projektId,
        { czlonekId: null, tresc: "Co można poprawić?", typ: "tekst", kolejnosc: 3 },
        POZA_OKNEM,
      );
      if (!oPytanieTeam2.ok || !oPytanieKG.ok || !oPytanieKoncowe.ok) {
        throw new Error("przygotowanie pytań nie powiodło się");
      }
      return { pTeam2: oPytanieTeam2.id, pKG: oPytanieKG.id, pKoncowe: oPytanieKoncowe.id };
    }

    it("odpowiedź o osobie spoza listy ocenianych (team2) -> zla_lista, nic nie zapisane", async () => {
      const { pTeam2 } = await dodajPytania();

      const wynik = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [{ pytanieId: pTeam2, ocenianyId: ids.mosty.team2, odpowiedz: "próba" }],
        }),
        OTWARTE,
      );

      expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
      expect(await db.query("select * from sm_formularze")).toHaveLength(0);
    });

    it("odpowiedź 'o sobie' na pytanie kierowane do kogoś innego -> zla_lista (podmiana ocenianyId)", async () => {
      const { pKG } = await dodajPytania();

      // Pytanie jest o KG (pyt.czlonekId = kg), ale zgłoszenie podaje ocenianyId = team1 (siebie).
      const wynik = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [{ pytanieId: pKG, ocenianyId: ids.mosty.team1, odpowiedz: "7" }],
        }),
        OTWARTE,
      );

      expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
    });

    it("duplikat pytanieId w odpowiedziach -> zla_lista, nic nie zapisane", async () => {
      const { pKoncowe } = await dodajPytania();

      const wynik = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [
            { pytanieId: pKoncowe, ocenianyId: null, odpowiedz: "pierwsza" },
            { pytanieId: pKoncowe, ocenianyId: null, odpowiedz: "druga" },
          ],
        }),
        OTWARTE,
      );

      expect(wynik).toEqual({ ok: false, blad: "zla_lista" });
      expect(await db.query("select * from sm_formularze")).toHaveLength(0);
    });

    it("odpowiedź na pytanie typu skala musi być liczbą całkowitą 0-10 jako tekst", async () => {
      const { pKG } = await dodajPytania();

      const zle = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [{ pytanieId: pKG, ocenianyId: ids.mosty.kg, odpowiedz: "11" }],
        }),
        OTWARTE,
      );
      expect(zle).toEqual({ ok: false, blad: "zla_ocena" });
      expect(await db.query("select * from sm_formularze")).toHaveLength(0);

      const zleTekst = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [{ pytanieId: pKG, ocenianyId: ids.mosty.kg, odpowiedz: "siedem" }],
        }),
        OTWARTE,
      );
      expect(zleTekst).toEqual({ ok: false, blad: "zla_ocena" });

      const dobre = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [{ pytanieId: pKG, ocenianyId: ids.mosty.kg, odpowiedz: "7" }],
        }),
        OTWARTE,
      );
      expect(dobre).toEqual({ ok: true });
    });

    it("poprawna odpowiedź na pytanie końcowe (czlonekId=null) zapisuje się", async () => {
      const { pKoncowe } = await dodajPytania();

      const wynik = await zapiszFormularz(
        db,
        ids.mosty.projektId,
        "team1@samorzad.ue.wroc.pl",
        zgloszenieZaTeam1(pelnaListaTeam1(), {
          odpowiedzi: [{ pytanieId: pKoncowe, ocenianyId: null, odpowiedz: "Więcej czasu na logistykę" }],
        }),
        OTWARTE,
      );

      expect(wynik).toEqual({ ok: true });
      const widok = await formularzDla(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", OTWARTE);
      expect(widok?.zapisane?.odpowiedzi[pKoncowe]).toBe("Więcej czasu na logistykę");
    });
  });
});

describe("historia odpowiedzi po usunięciu pytania", () => {
  it("odpowiedź i jej skopiowana treść przetrwają usunięcie pytania po zamknięciu okna", async () => {
    const dodane = await zapiszPytanie(
      db,
      ids.mosty.projektId,
      { czlonekId: null, tresc: "Pytanie do usunięcia później", typ: "tekst", kolejnosc: 1 },
      POZA_OKNEM,
    );
    expect(dodane.ok).toBe(true);
    if (!dodane.ok) return;

    const zapis = await zapiszFormularz(
      db,
      ids.mosty.projektId,
      "team1@samorzad.ue.wroc.pl",
      {
        oceny: [
          { ocenianyId: ids.mosty.kg, ocena: 8, uzasadnienie: "" },
          { ocenianyId: ids.mosty.wice, ocena: 8, uzasadnienie: "" },
          { ocenianyId: ids.mosty.czLogistyka, ocena: 8, uzasadnienie: "" },
        ],
        wyroznienieId: null,
        komentarz: "",
        odpowiedzi: [{ pytanieId: dodane.id, ocenianyId: null, odpowiedz: "Odpowiedź do zachowania" }],
      },
      OTWARTE,
    );
    expect(zapis).toEqual({ ok: true });

    // Okno zamknięte - usunięcie pytania przechodzi (poza oknem projektu).
    const usuniecie = await usunPytanie(db, dodane.id, POZA_OKNEM);
    expect(usuniecie).toEqual({ ok: true });

    const wiersze = await db.query<{ pytanie_id: string | null; tresc_pytania: string; odpowiedz: string | null }>(
      "select pytanie_id, tresc_pytania, odpowiedz from sm_odpowiedzi",
    );
    expect(wiersze).toHaveLength(1);
    expect(wiersze[0]?.pytanie_id).toBeNull();
    expect(wiersze[0]?.tresc_pytania).toBe("Pytanie do usunięcia później");
    expect(wiersze[0]?.odpowiedz).toBe("Odpowiedź do zachowania");
  });
});

describe("statusOddania", () => {
  it("pokazuje oddano tylko dla osób, które mają formularz", async () => {
    await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1([
      { ocenianyId: ids.mosty.kg, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.czLogistyka, ocena: 8, uzasadnienie: "" },
    ]), OTWARTE);

    const status = await statusOddania(db, ids.mosty.projektId, "2026-12");

    const team1 = status.find((s) => s.czlonek.id === ids.mosty.team1);
    const team2 = status.find((s) => s.czlonek.id === ids.mosty.team2);

    expect(team1?.oddano).toBe(true);
    expect(team1?.wyslano).not.toBeNull();
    expect(team2?.oddano).toBe(false);
    expect(team2?.wyslano).toBeNull();
  });
});

describe("projektyDoOceny", () => {
  it("nie zwraca projektu, którego miesiąc finałowy już minął", async () => {
    // Dni Adaptacyjne: finał 2026-12. Luty 2027 jest poza miesiącami projektu.
    const wynik = await projektyDoOceny(db, "da.kg@samorzad.ue.wroc.pl", new Date("2027-03-03T10:00:00+01:00")) // okno za luty 2027;
    expect(wynik.find((w) => w.projekt.id === ids.dniAdaptacyjne.projektId)).toBeUndefined();
  });

  it("zwraca projekt, w którym dany miesiąc mieści się w trwaniu projektu i osoba jest aktywna", async () => {
    const wynik = await projektyDoOceny(db, "kg@samorzad.ue.wroc.pl", OTWARTE);
    const wpis = wynik.find((w) => w.projekt.id === ids.mosty.projektId);
    expect(wpis).toBeDefined();
    expect(wpis?.oddano).toBe(false);
  });

  it("oddano=true po wysłaniu formularza", async () => {
    await zapiszFormularz(db, ids.mosty.projektId, "team1@samorzad.ue.wroc.pl", zgloszenieZaTeam1([
      { ocenianyId: ids.mosty.kg, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.mosty.czLogistyka, ocena: 8, uzasadnienie: "" },
    ]), OTWARTE);

    const wynik = await projektyDoOceny(db, "team1@samorzad.ue.wroc.pl", OTWARTE);
    expect(wynik.find((w) => w.projekt.id === ids.mosty.projektId)?.oddano).toBe(true);
  });
});
