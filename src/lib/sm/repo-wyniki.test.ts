import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "./testowa-baza";
import { nowaBazaTestowa } from "./testowa-baza";
import { wstawFixture, wstawOcenyDniAdaptacyjne, type FixtureIds } from "./fixture-testowa";
import { zapiszFormularz, type ZgloszenieOcen } from "./repo-oceny";
import { dodajCzlonka, zakonczOkres, zapiszPytanie } from "./repo-projekty";
import { miesiaceZWynikami, mnozniki, policzIZapisz, wynikiDlaKoordynatora, wynikiPelne, zapiszMnoznik } from "./repo-wyniki";

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

let db: BazaTestowa;
let ids: FixtureIds;

const PROJEKTOWIEC = "projektowiec@samorzad.ue.wroc.pl";
// Okno ocen za grudzień 2026 (1-5 stycznia 2027).
const OTWARTE = new Date("2027-01-03T10:00:00+01:00");
// Poza jakimkolwiek oknem - do dopisywania pytań projektowca.
const POZA_OKNEM = new Date("2027-01-10T10:00:00+01:00");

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

async function zapiszZaDniAdaptacyjne(
  email: string,
  oceny: ZgloszenieOcen["oceny"],
  nadpisania: Partial<ZgloszenieOcen> = {},
): Promise<void> {
  const wynik = await zapiszFormularz(
    db,
    ids.dniAdaptacyjne.projektId,
    email,
    { oceny, wyroznienieId: null, komentarz: "", odpowiedzi: [], ...nadpisania },
    OTWARTE,
  );
  if (!wynik.ok) throw new Error(`zapis formularza ${email} nie powiódł się (${wynik.blad})`);
}

describe("policzIZapisz", () => {
  it("liczy i zapisuje wynik KG za grudzień zgodnie z policzWyniki (średnia 6,80 × mnożnik finałowy 3,2 = 21,76)", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);

    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const wiersze = await db.query<{ czlonek_id: string; wynik: string; srednia: string }>(
      "select czlonek_id, wynik, srednia from sm_wyniki where projekt_id = $1 and miesiac = $2",
      [ids.dniAdaptacyjne.projektId, "2026-12"],
    );
    const kgWiersz = wiersze.find((w) => w.czlonek_id === ids.dniAdaptacyjne.kg);

    expect(kgWiersz).toBeDefined();
    expect(Number(kgWiersz?.srednia)).toBe(6.8);
    expect(Number(kgWiersz?.wynik)).toBe(21.76);

    const przeliczenia = await db.query("select * from sm_przeliczenia where projekt_id = $1 and miesiac = $2", [
      ids.dniAdaptacyjne.projektId,
      "2026-12",
    ]);
    expect(przeliczenia).toHaveLength(1);
  });

  it("zapisuje wiersz z mnoznik=null dla realnego członka, gdy jego grupa nie ma mnożnika finałowego (nie myli tego z zewnętrznym)", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);

    // Grupa "zarząd" (wice, cz) dla skali "srednie" traci mnożnik finałowy -
    // to dane w panelu (edytowalne przez superadmina), nie stała w kodzie.
    await zapiszMnoznik(db, { skala: "srednie", grupa: "zarzad", zwykly: 1.5, finalowy: null });

    // Grudzień jest miesiącem finałowym Dni Adaptacyjnych (finalMiesiac).
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const wiersze = await db.query<{ czlonek_id: string; mnoznik: string | null; wynik: string | null; srednia: string | null }>(
      "select czlonek_id, mnoznik, wynik, srednia from sm_wyniki where projekt_id = $1 and miesiac = $2",
      [ids.dniAdaptacyjne.projektId, "2026-12"],
    );

    // Wice i obaj CZ są w grupie "zarząd" - wiersz musi ISTNIEĆ (to nie
    // oceniający z zewnątrz), ale z mnoznik=null i wynik=null.
    for (const idCzlonka of [ids.dniAdaptacyjne.wice, ids.dniAdaptacyjne.cz1, ids.dniAdaptacyjne.cz2]) {
      const wiersz = wiersze.find((w) => w.czlonek_id === idCzlonka);
      expect(wiersz).toBeDefined();
      expect(wiersz?.mnoznik).toBeNull();
      expect(wiersz?.wynik).toBeNull();
      // Średnia (z ocen, które realnie dostali) musi zostać policzona mimo braku mnożnika.
      expect(wiersz?.srednia).not.toBeNull();
    }

    // KG ma własną grupę (nie "zarząd") - jego wynik się liczy normalnie.
    const wierszKg = wiersze.find((w) => w.czlonek_id === ids.dniAdaptacyjne.kg);
    expect(wierszKg?.mnoznik).not.toBeNull();
    expect(wierszKg?.wynik).not.toBeNull();
  });

  it("nie wymyśla oceny 5 dla ratera, który oddał formularz, ale nie ocenił tej osoby (np. dopisanej do składu po fakcie)", async () => {
    const { kg, wice, cz1, cz2, team1, projektId } = ids.dniAdaptacyjne;

    // Wice składa formularz PRZED dopisaniem nowego członka Teamu - jego
    // lista (4 osoby) jest w tej chwili kompletna i poprawna.
    await zapiszZaDniAdaptacyjne("da.wice@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
    ]);

    // Projektowiec dopisuje nowego członka Teamu (pion "Program", jak cz1)
    // do składu grudnia PO złożeniu formularza przez Wice.
    const dodanyTeam2 = await dodajCzlonka(db, projektId, {
      email: "da.team2@samorzad.ue.wroc.pl",
      imieNazwisko: "Piotr Nowy",
      funkcja: "team",
      pion: "Program",
      odMiesiaca: "2026-12",
      doMiesiaca: null,
    });
    expect(dodanyTeam2.ok).toBe(true);
    if (!dodanyTeam2.ok) return;
    const team2 = dodanyTeam2.id;

    // Reszta formularzy jest składana PO dopisaniu team2, więc musi go
    // uwzględniać tam, gdzie wynika to z aktualnej macierzy kogoOcenia
    // (cz1 ma ten sam pion co team2).
    await zapiszZaDniAdaptacyjne("da.kg@samorzad.ue.wroc.pl", [
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team2, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz2@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.team1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 6, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wiceprzewodniczaca@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
    ]);

    await policzIZapisz(db, projektId, "2026-12", PROJEKTOWIEC);
    const wynik = await wynikiPelne(db, projektId, "2026-12");

    // team2 jest w macierzy kogoOcenia ocenianym przez Wice (rates everyone)
    // i cz1 (ten sam pion) - ale formularz Wice nie zawiera oceny team2
    // (złożony wcześniej). Taka ocena NIE MOŻE być wymyślona jako 5 -
    // powinien zostać tylko jeden, realny wpis od cz1.
    const wierszTeam2 = wynik?.wiersze.find((w) => w.czlonek.id === team2);
    expect(wierszTeam2).toBeDefined();
    expect(wierszTeam2?.oceny).toHaveLength(1);
    expect(wierszTeam2?.oceny[0]).toMatchObject({ ocena: 8, zastepcza: false });
    expect(wierszTeam2?.oceny[0]?.od?.email).toBe("da.cz1@samorzad.ue.wroc.pl");
  });

  it("nie zapisuje wiersza wyniku dla oceniającego z zewnątrz", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const wiersze = await db.query(
      "select * from sm_wyniki where projekt_id = $1 and miesiac = $2 and czlonek_id = $3",
      [ids.dniAdaptacyjne.projektId, "2026-12", ids.dniAdaptacyjne.wiceprzewodniczaca],
    );
    expect(wiersze).toHaveLength(0);
  });

  it("ponowne przeliczenie po korekcie składu zmienia wynik i dodaje drugi wpis w historii przeliczeń", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const [pierwszy] = await db.query<{ wynik: string }>(
      "select wynik from sm_wyniki where projekt_id = $1 and miesiac = $2 and czlonek_id = $3",
      [ids.dniAdaptacyjne.projektId, "2026-12", ids.dniAdaptacyjne.kg],
    );

    // Korekta składu: team1 w rzeczywistości skończył pracę w projekcie w
    // listopadzie - projektowiec poprawia skład (nie jest już aktywny w
    // grudniu), co zmienia grono oceniających KG, więc i jego wynik.
    await zakonczOkres(db, ids.dniAdaptacyjne.team1, "2026-11");

    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", "superadmin@samorzad.ue.wroc.pl");

    const [drugi] = await db.query<{ wynik: string }>(
      "select wynik from sm_wyniki where projekt_id = $1 and miesiac = $2 and czlonek_id = $3",
      [ids.dniAdaptacyjne.projektId, "2026-12", ids.dniAdaptacyjne.kg],
    );

    expect(Number(drugi?.wynik)).not.toBe(Number(pierwszy?.wynik));
    // Bez team1: raterzy KG to wice, cz1, cz2, zewnętrzna - po 7 każdy -> średnia 7,0 × 3,2 = 22,4.
    expect(Number(drugi?.wynik)).toBe(22.4);

    const wszystkieWiersze = await db.query(
      "select * from sm_wyniki where projekt_id = $1 and miesiac = $2 and czlonek_id = $3",
      [ids.dniAdaptacyjne.projektId, "2026-12", ids.dniAdaptacyjne.kg],
    );
    expect(wszystkieWiersze).toHaveLength(1);

    const przeliczenia = await db.query<{ kto: string }>(
      "select kto from sm_przeliczenia where projekt_id = $1 and miesiac = $2 order by kiedy",
      [ids.dniAdaptacyjne.projektId, "2026-12"],
    );
    expect(przeliczenia).toHaveLength(2);
    expect(przeliczenia.map((p) => p.kto)).toEqual([PROJEKTOWIEC, "superadmin@samorzad.ue.wroc.pl"]);
  });
});

describe("wynikiPelne", () => {
  it("zwraca null, gdy miesiąc nie został policzony", async () => {
    const wynik = await wynikiPelne(db, ids.dniAdaptacyjne.projektId, "2026-12");
    expect(wynik).toBeNull();
  });

  it("zwraca nazwiska oceniających i oznacza oceny zastępcze 5 dla osoby, która nie oddała formularza", async () => {
    const { kg, wice, cz1, cz2, team1 } = ids.dniAdaptacyjne;

    await zapiszZaDniAdaptacyjne("da.kg@samorzad.ue.wroc.pl", [
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wice@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "dobry kontakt" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.team1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 6, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wiceprzewodniczaca@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
    ]);
    // cz2 (Maria Logistyczna) nie oddaje formularza - kara: kg, wice, cz1
    // (ci, kogo miała ocenić) dostają od niej zastępczą ocenę 5.

    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);
    const wynik = await wynikiPelne(db, ids.dniAdaptacyjne.projektId, "2026-12");

    expect(wynik).not.toBeNull();

    const wierszKg = wynik?.wiersze.find((w) => w.czlonek.id === kg);
    expect(wierszKg).toBeDefined();

    const ocenaOdWice = wierszKg?.oceny.find((o) => o.od?.email === "da.wice@samorzad.ue.wroc.pl");
    expect(ocenaOdWice?.od?.imieNazwisko).toBe("Karolina Wicekoordynatorka");
    expect(ocenaOdWice).toMatchObject({ ocena: 7, uzasadnienie: "dobry kontakt", zastepcza: false });

    const zastepczaOdCz2 = wierszKg?.oceny.find((o) => o.od?.email === "da.cz2@samorzad.ue.wroc.pl");
    expect(zastepczaOdCz2?.od?.imieNazwisko).toBe("Maria Logistyczna");
    expect(zastepczaOdCz2).toMatchObject({ ocena: 5, uzasadnienie: "", zastepcza: true });
  });
});

describe("wynikiDlaKoordynatora", () => {
  it("zwraca null, gdy miesiąc nie został policzony", async () => {
    const wynik = await wynikiDlaKoordynatora(db, ids.dniAdaptacyjne.projektId, "2026-12", "da.kg@samorzad.ue.wroc.pl");
    expect(wynik).toBeNull();
  });

  it("nie zawiera wiersza KG, zeruje wszystkie „od” i usuwa pytania o KG", async () => {
    const { kg, wice, cz1, cz2, team1, projektId } = ids.dniAdaptacyjne;

    const pytanieOKg = await zapiszPytanie(
      db,
      projektId,
      { czlonekId: kg, tresc: "Pytanie o KG", typ: "tekst", kolejnosc: 1 },
      POZA_OKNEM,
    );
    expect(pytanieOKg.ok).toBe(true);
    if (!pytanieOKg.ok) return;

    await zapiszZaDniAdaptacyjne("da.kg@samorzad.ue.wroc.pl", [
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne(
      "da.wice@samorzad.ue.wroc.pl",
      [
        { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
        { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
        { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
      ],
      { odpowiedzi: [{ pytanieId: pytanieOKg.id, ocenianyId: kg, odpowiedz: "Świetny kontakt" }] },
    );
    await zapiszZaDniAdaptacyjne("da.cz1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne(
      "da.cz2@samorzad.ue.wroc.pl",
      [
        { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
        { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      ],
      { komentarz: "Super miesiąc" },
    );
    await zapiszZaDniAdaptacyjne("da.team1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 6, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wiceprzewodniczaca@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
    ]);

    await policzIZapisz(db, projektId, "2026-12", PROJEKTOWIEC);
    const wynik = await wynikiDlaKoordynatora(db, projektId, "2026-12", "DA.KG@Samorzad.UE.wroc.PL");

    expect(wynik).not.toBeNull();
    expect(wynik?.wiersze.some((w) => w.czlonek.id === kg)).toBe(false);

    for (const w of wynik?.wiersze ?? []) {
      expect(w.oceny.every((o) => o.od === null)).toBe(true);
      expect(w.odpowiedzi.every((o) => o.od === null)).toBe(true);
      expect(w.odpowiedzi.some((o) => o.pytanie === "Pytanie o KG")).toBe(false);
    }
    expect(wynik?.komentarze.every((k) => k.od === null)).toBe(true);
    expect((wynik?.komentarze.length ?? 0) > 0).toBe(true);
  });

  it("zwraca null, gdy podany e-mail nie jest aktywnym koordynatorem (KG, Wice) tego projektu w tym miesiącu", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const wynik = await wynikiDlaKoordynatora(db, ids.dniAdaptacyjne.projektId, "2026-12", "da.cz1@samorzad.ue.wroc.pl");
    expect(wynik).toBeNull();
    expect(await wynikiDlaKoordynatora(db, ids.dniAdaptacyjne.projektId, "2026-12", "kg@samorzad.ue.wroc.pl")).toBeNull();
  });

  it("Wicekoordynator widzi wyniki bez własnego wiersza (od 14.12.2026)", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const wynik = await wynikiDlaKoordynatora(db, ids.dniAdaptacyjne.projektId, "2026-12", "da.wice@samorzad.ue.wroc.pl");
    expect(wynik).not.toBeNull();
    const emaile = wynik!.wiersze.map((w) => w.czlonek.email);
    expect(emaile).toContain("da.kg@samorzad.ue.wroc.pl");
    expect(emaile).not.toContain("da.wice@samorzad.ue.wroc.pl");
  });

  it("kolejność ocen w widoku KG NIE wynika z kolejności (roli) oceniającego - nie zdradza, kto ocenił", async () => {
    const { kg, wice, cz1, cz2, team1, projektId } = ids.dniAdaptacyjne;

    // KG swojego wiersza w widoku KG nie ma (usuwa się razem z jego
    // wierszem) - sprawdzamy więc anonimizację na kimś innym, kogo wiersz
    // ZOSTAJE w widoku: Wice. Raterzy Wice (wg kogoOcenia) to w tej stałej
    // kolejności (KG, CZ „Łukasz" < CZ „Maria", Team): kg, cz1, cz2, team1.
    // Oceny dobrane tak, żeby sortowanie "po roli" i "po wartości" dało
    // RÓŻNĄ kolejność - inaczej test niczego by nie dowodził.
    await zapiszZaDniAdaptacyjne("da.kg@samorzad.ue.wroc.pl", [
      { ocenianyId: wice, ocena: 6, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wice@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 10, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 7, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 7, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz2@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 5, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 7, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.team1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 6, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 9, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wiceprzewodniczaca@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
    ]);

    await policzIZapisz(db, projektId, "2026-12", PROJEKTOWIEC);
    const wynik = await wynikiDlaKoordynatora(db, projektId, "2026-12", "da.kg@samorzad.ue.wroc.pl");

    const wierszWice = wynik?.wiersze.find((w) => w.czlonek.id === wice);
    expect(wierszWice).toBeDefined();

    const oceny = wierszWice?.oceny.map((o) => o.ocena) ?? [];
    // Kolejność "po roli" (kg, cz1, cz2, team1) byłaby [6, 10, 5, 9] -
    // widok KG musi dać inną kolejność (tu: malejąco po ocenie).
    expect(oceny).not.toEqual([6, 10, 5, 9]);
    expect(oceny).toEqual([10, 9, 6, 5]);
    expect(wierszWice?.oceny.every((o) => o.od === null)).toBe(true);
  });

  // Dwie oceny identyczne na WSZYSTKICH widocznych polach poza "zastepcza"
  // (ocena=5, uzasadnienie="") są rozstrzygającym przypadkiem: gdyby
  // sortowanie porównywało tylko ocenę i uzasadnienie, taki remis zostałby w
  // kolejności PRZED sortowaniem (JS Array.sort jest stabilny) - czyli w
  // kolejności rater'ów, którą widok KG ma właśnie ukrywać (np. zdradziłoby,
  // KTO nie oddał formularza dla tej osoby). Dwa scenariusze niżej (rater
  // zastępczy pierwszy/drugi w kolejności ról wśród raterów Wice) dowodzą,
  // że wynikowa kolejność bierze się z komparatora (prawdziwa ocena przed
  // zastępczą), nie z przypadkowego ułożenia rater'ów.
  it("remis ocena=5/uzasadnienie - prawdziwa ocena przed zastępczą, gdy zastępczy rater jest PIERWSZY w kolejności ról (KG)", async () => {
    const { wice, cz1, cz2, team1, projektId } = ids.dniAdaptacyjne;

    // KG (pierwszy w kolejności ról wśród raterów Wice) nie oddaje
    // formularza wcale - Wice dostaje od niego zastępczą ocenę 5.
    // CZ1 (drugi w kolejności) oddaje formularz z PRAWDZIWĄ oceną 5
    // (to samo uzasadnienie: "") - identyczny widoczny wpis poza "zastepcza".
    await zapiszZaDniAdaptacyjne("da.cz1@samorzad.ue.wroc.pl", [
      { ocenianyId: ids.dniAdaptacyjne.kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 5, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 7, uzasadnienie: "" },
      { ocenianyId: team1, ocena: 7, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz2@samorzad.ue.wroc.pl", [
      { ocenianyId: ids.dniAdaptacyjne.kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 9, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 7, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.team1@samorzad.ue.wroc.pl", [
      { ocenianyId: ids.dniAdaptacyjne.kg, ocena: 6, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wiceprzewodniczaca@samorzad.ue.wroc.pl", [
      { ocenianyId: ids.dniAdaptacyjne.kg, ocena: 7, uzasadnienie: "" },
    ]);
    // da.kg nie oddaje formularza w tym scenariuszu (stąd zastępcza ocena
    // Wice od KG) - nie przeszkadza, że KG i tak jest wywołującym widok
    // (wynikiDlaKoordynatora nie wymaga, żeby KG sam oddał formularz).

    await policzIZapisz(db, projektId, "2026-12", PROJEKTOWIEC);
    const wynik = await wynikiDlaKoordynatora(db, projektId, "2026-12", "da.kg@samorzad.ue.wroc.pl");
    const wierszWice = wynik?.wiersze.find((w) => w.czlonek.id === wice);

    expect(wierszWice?.oceny.map((o) => ({ ocena: o.ocena, zastepcza: o.zastepcza }))).toEqual([
      { ocena: 9, zastepcza: false },
      { ocena: 8, zastepcza: false },
      { ocena: 5, zastepcza: false }, // CZ1 - prawdziwa
      { ocena: 5, zastepcza: true }, // KG - zastępcza, mimo że KG jest PIERWSZY w kolejności ról
    ]);
  });

  it("remis ocena=5/uzasadnienie - prawdziwa ocena przed zastępczą, gdy zastępczy rater jest DRUGI w kolejności ról (KG)", async () => {
    const { kg, wice, cz2, projektId } = ids.dniAdaptacyjne;

    // Odwrotnie niż wyżej: KG (pierwszy w kolejności ról) oddaje formularz z
    // prawdziwą oceną 5. CZ1 (drugi w kolejności) nie oddaje formularza
    // wcale - Wice dostaje od niego zastępczą 5. Bez poprawki (sam
    // Array.sort, stabilny, bez "zastepcza" w komparatorze) ten scenariusz
    // dałby "poprawny" wynik przez przypadek (prawdziwa ocena i tak jest
    // pierwsza w kolejności ról) - dlatego potrzebny jest też scenariusz
    // wyżej, gdzie przypadek działałby na niekorzyść.
    await zapiszZaDniAdaptacyjne("da.kg@samorzad.ue.wroc.pl", [
      { ocenianyId: wice, ocena: 5, uzasadnienie: "" },
      { ocenianyId: ids.dniAdaptacyjne.cz1, ocena: 7, uzasadnienie: "" },
      { ocenianyId: cz2, ocena: 7, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.cz2@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 9, uzasadnienie: "" },
      { ocenianyId: ids.dniAdaptacyjne.cz1, ocena: 7, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.team1@samorzad.ue.wroc.pl", [
      { ocenianyId: kg, ocena: 6, uzasadnienie: "" },
      { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
      { ocenianyId: ids.dniAdaptacyjne.cz1, ocena: 8, uzasadnienie: "" },
    ]);
    await zapiszZaDniAdaptacyjne("da.wiceprzewodniczaca@samorzad.ue.wroc.pl", [{ ocenianyId: kg, ocena: 7, uzasadnienie: "" }]);
    // da.cz1 nie oddaje formularza w tym scenariuszu.

    await policzIZapisz(db, projektId, "2026-12", PROJEKTOWIEC);
    const wynik = await wynikiDlaKoordynatora(db, projektId, "2026-12", "da.kg@samorzad.ue.wroc.pl");
    const wierszWice = wynik?.wiersze.find((w) => w.czlonek.id === wice);

    expect(wierszWice?.oceny.map((o) => ({ ocena: o.ocena, zastepcza: o.zastepcza }))).toEqual([
      { ocena: 9, zastepcza: false },
      { ocena: 8, zastepcza: false },
      { ocena: 5, zastepcza: false }, // KG - prawdziwa
      { ocena: 5, zastepcza: true }, // CZ1 - zastępcza, i tym razem DRUGI w kolejności ról
    ]);
  });
});

describe("miesiaceZWynikami", () => {
  it("zwraca policzone miesiące projektu od najstarszego, bez powtórzeń i bez cudzych projektów", async () => {
    expect(await miesiaceZWynikami(db, ids.dniAdaptacyjne.projektId)).toEqual([]);

    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-10", PROJEKTOWIEC);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);
    await policzIZapisz(db, ids.mosty.projektId, "2027-01", PROJEKTOWIEC);

    expect(await miesiaceZWynikami(db, ids.dniAdaptacyjne.projektId)).toEqual(["2026-10", "2026-12"]);
  });
});

describe("mnozniki i zapiszMnoznik", () => {
  it("zwraca domyślne mnożniki z migracji (11 wierszy - male/srednie/wieksze/duze)", async () => {
    const lista = await mnozniki(db);
    expect(lista).toHaveLength(11);
    expect(lista.find((m) => m.skala === "srednie" && m.grupa === "kg")).toEqual({
      skala: "srednie",
      grupa: "kg",
      zwykly: 1.6,
      finalowy: 3.2,
    });
  });

  it("nadpisuje istniejący wiersz (upsert po skala+grupa)", async () => {
    await zapiszMnoznik(db, { skala: "male", grupa: "kg", zwykly: 1.7, finalowy: 3.4 });

    const lista = await mnozniki(db);
    expect(lista.find((m) => m.skala === "male" && m.grupa === "kg")).toEqual({
      skala: "male",
      grupa: "kg",
      zwykly: 1.7,
      finalowy: 3.4,
    });
    expect(lista).toHaveLength(11);
  });

  it("odrzuca mnożnik zwykły <= 0", async () => {
    await expect(zapiszMnoznik(db, { skala: "male", grupa: "team", zwykly: 0, finalowy: 2 })).rejects.toThrow();
  });

  it("odrzuca mnożnik finałowy <= 0, ale null (brak mnożnika finałowego dla tej grupy) przechodzi", async () => {
    await expect(zapiszMnoznik(db, { skala: "male", grupa: "team", zwykly: 1, finalowy: 0 })).rejects.toThrow();
    await expect(zapiszMnoznik(db, { skala: "male", grupa: "team", zwykly: 1, finalowy: null })).resolves.not.toThrow();
  });
});
