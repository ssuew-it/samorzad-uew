import { beforeEach, describe, expect, it } from "vitest";
import type { Db } from "./db";
import { wstawFixture, type FixtureIds } from "./fixture-testowa";
import { formularzDla, projektyDoOceny, statusOddania, zapiszFormularz, type ZgloszenieOcen } from "./repo-oceny";
import { nowaBazaTestowa } from "./testowa-baza";

let db: Db;
let ids: FixtureIds;

// 3 stycznia 2027 - okno ocen za grudzień 2026 (1-5 stycznia) jest otwarte.
const OTWARTE = new Date("2027-01-03T10:00:00+01:00");
// 6 stycznia 2027 - okno już zamknięte.
const ZAMKNIETE = new Date("2027-01-06T10:00:00+01:00");

function zgloszenieZaTeam1(oceny: ZgloszenieOcen["oceny"], nadpisania: Partial<ZgloszenieOcen> = {}): ZgloszenieOcen {
  return { oceny, wyroznienieId: null, komentarz: "", odpowiedzi: [], ...nadpisania };
}

beforeEach(async () => {
  db = await nowaBazaTestowa();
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
    const wynik = await projektyDoOceny(db, "da.kg@samorzad.ue.wroc.pl", "2027-02");
    expect(wynik.find((w) => w.projekt.id === ids.dniAdaptacyjne.projektId)).toBeUndefined();
  });

  it("zwraca projekt, w którym dany miesiąc mieści się w trwaniu projektu i osoba jest aktywna", async () => {
    const wynik = await projektyDoOceny(db, "kg@samorzad.ue.wroc.pl", "2026-12");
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

    const wynik = await projektyDoOceny(db, "team1@samorzad.ue.wroc.pl", "2026-12");
    expect(wynik.find((w) => w.projekt.id === ids.mosty.projektId)?.oddano).toBe(true);
  });
});
