import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "./testowa-baza";
import { nowaBazaTestowa } from "./testowa-baza";
import { wstawFixture, wstawOcenyDniAdaptacyjne, type FixtureIds } from "./fixture-testowa";
import { zapiszFormularz, type ZgloszenieOcen } from "./repo-oceny";
import { zakonczOkres, zapiszPytanie } from "./repo-projekty";
import { mnozniki, policzIZapisz, wynikiDlaKg, wynikiPelne, zapiszMnoznik } from "./repo-wyniki";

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

describe("wynikiDlaKg", () => {
  it("zwraca null, gdy miesiąc nie został policzony", async () => {
    const wynik = await wynikiDlaKg(db, ids.dniAdaptacyjne.projektId, "2026-12", "da.kg@samorzad.ue.wroc.pl");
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
    const wynik = await wynikiDlaKg(db, projektId, "2026-12", "DA.KG@Samorzad.UE.wroc.PL");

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

  it("zwraca null, gdy podany e-mail nie jest aktywnym KG tego projektu w tym miesiącu", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    await policzIZapisz(db, ids.dniAdaptacyjne.projektId, "2026-12", PROJEKTOWIEC);

    const wynik = await wynikiDlaKg(db, ids.dniAdaptacyjne.projektId, "2026-12", "da.wice@samorzad.ue.wroc.pl");
    expect(wynik).toBeNull();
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
