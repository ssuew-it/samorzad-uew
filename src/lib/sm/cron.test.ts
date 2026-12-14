import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { Db } from "./db";
import type { BazaTestowa } from "./testowa-baza";
import { nowaBazaTestowa } from "./testowa-baza";
import { wstawFixture, wstawOcenyDniAdaptacyjne, type FixtureIds } from "./fixture-testowa";
import { zapiszFormularz } from "./repo-oceny";
import { autoryzujCron } from "./cron-auth";
import { uruchomCron } from "./cron";
import type { Mail, Mailer } from "./powiadomienia";

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

let db: BazaTestowa;
let ids: FixtureIds;

const PROJEKTOWIEC = "projektowiec@samorzad.ue.wroc.pl";

// Cron Vercela: codziennie 21:00 UTC (22:00 zimą w Warszawie) - ten sam dzień kalendarzowy w Warszawie.
const dzien = (iso: string) => new Date(`${iso}T21:00:00Z`);
const J1 = dzien("2027-01-01");
const J2 = dzien("2027-01-02");
const J3 = dzien("2027-01-03");
const J4 = dzien("2027-01-04");
const J5 = dzien("2027-01-05");
const J6 = dzien("2027-01-06");
const J7 = dzien("2027-01-07");
// W oknie ocen za grudzień - do zapisu formularzy.
const W_OKNIE = new Date("2027-01-03T10:00:00+01:00");

const MOSTY = [
  "kg@samorzad.ue.wroc.pl",
  "wice@samorzad.ue.wroc.pl",
  "cz.logistyka@samorzad.ue.wroc.pl",
  "cz.pr@samorzad.ue.wroc.pl",
  "team1@samorzad.ue.wroc.pl",
  "team2@samorzad.ue.wroc.pl",
  "team3@samorzad.ue.wroc.pl",
  "team4@samorzad.ue.wroc.pl",
  "wiceprzewodniczaca@samorzad.ue.wroc.pl",
];
const DNI_ADAPTACYJNE = [
  "da.kg@samorzad.ue.wroc.pl",
  "da.wice@samorzad.ue.wroc.pl",
  "da.cz1@samorzad.ue.wroc.pl",
  "da.cz2@samorzad.ue.wroc.pl",
  "da.team1@samorzad.ue.wroc.pl",
  "da.wiceprzewodniczaca@samorzad.ue.wroc.pl",
];
const WSZYSCY = [...MOSTY, ...DNI_ADAPTACYJNE].sort();

type Wywolanie = { maile: Mail[]; limitCzasuMs: number | undefined };

/** Mailer w pamięci: każda udana paczka zapamiętana; `rzuca(n)` - wyjątek przy n-tym wywołaniu (od 1). */
function mailerTestowy(
  rzuca?: (wywolanie: number) => boolean,
  poWyslaniu?: () => void,
): Mailer & { paczki: Mail[][]; wywolania: Wywolanie[] } {
  const paczki: Mail[][] = [];
  const wywolania: Wywolanie[] = [];
  return {
    paczki,
    wywolania,
    async wyslij(maile, opcje) {
      wywolania.push({ maile, limitCzasuMs: opcje?.limitCzasuMs });
      if (rzuca?.(wywolania.length)) throw new Error("Apps Script nie odpowiada");
      paczki.push(maile);
      poWyslaniu?.();
      return { wyslane: maile.length, bledy: [] };
    },
  };
}

const adresy = (maile: Mail[]) => maile.map((m) => m.do).sort();

async function wysylki(): Promise<{ projekt_id: string; miesiac: string; rodzaj: string }[]> {
  return db.query("select projekt_id, miesiac, rodzaj from sm_wysylki order by rodzaj, projekt_id");
}

async function sloty(rodzaj: string): Promise<string[]> {
  const wiersze = await db.query<{ projekt_id: string }>("select projekt_id from sm_wysylki where rodzaj = $1 order by projekt_id", [
    rodzaj,
  ]);
  return wiersze.map((w) => w.projekt_id);
}

async function liczbaWynikow(projektId: string, m: string): Promise<number> {
  const [w] = await db.query<{ n: number }>("select count(*)::int as n from sm_wyniki where projekt_id = $1 and miesiac = $2", [
    projektId,
    m,
  ]);
  return w.n;
}

async function team1MostowOddaje(): Promise<void> {
  const { kg, wice, czLogistyka } = ids.mosty;
  const zapis = await zapiszFormularz(
    db,
    ids.mosty.projektId,
    "team1@samorzad.ue.wroc.pl",
    {
      oceny: [kg, wice, czLogistyka].map((id) => ({ ocenianyId: id, ocena: 8, uzasadnienie: "" })),
      wyroznienieId: null,
      komentarz: "",
      odpowiedzi: [],
    },
    W_OKNIE,
  );
  expect(zapis.ok).toBe(true);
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
  vi.restoreAllMocks();
});

describe("uruchomCron - otwarcie okna (1-3. dnia)", () => {
  it("1. dnia jedna paczka do wszystkich oceniających ze wszystkich projektów", async () => {
    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J1, mailer);

    expect(mailer.paczki).toHaveLength(1);
    expect(adresy(mailer.paczki[0])).toEqual(WSZYSCY);
    for (const mail of mailer.paczki[0]) {
      expect(mail.temat).toContain("grudzień 2026");
      expect(mail.link).toBe("https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny");
      // Personalizacja ze składu: imię i lista osób, które ta osoba ocenia.
      expect(mail.powitanie).toMatch(/^Cześć, \S+!$/);
      expect(mail.lista?.pozycje.length).toBeGreaterThan(0);
    }
    expect(mailer.paczki[0].find((m) => m.do === "kg@samorzad.ue.wroc.pl")?.temat).toContain("Mosty Ekonomiczne");
    expect(mailer.paczki[0].find((m) => m.do === "da.kg@samorzad.ue.wroc.pl")?.temat).toContain("Dni Adaptacyjne");
    expect(wynik).toEqual({ wyslane: 15, policzone: 0 });
    expect((await wysylki()).map((w) => `${w.rodzaj}:${w.miesiac}`)).toEqual(["otwarcie:2026-12", "otwarcie:2026-12"]);
  });

  it("oceniający z zewnątrz dostaje treść bez zdania o własnej średniej", async () => {
    const mailer = mailerTestowy();
    await uruchomCron(db, J1, mailer);
    const zewn = mailer.paczki[0].find((m) => m.do === "wiceprzewodniczaca@samorzad.ue.wroc.pl")!;
    const team = mailer.paczki[0].find((m) => m.do === "team1@samorzad.ue.wroc.pl")!;
    expect(zewn.tresc).not.toMatch(/średni/);
    expect(team.tresc).toMatch(/Twoja średnia za ten miesiąc wyniesie 5/);
  });

  it("kolejne uruchomienia 1., 2. i 3. dnia nie wysyłają nic nowego", async () => {
    await uruchomCron(db, J1, mailerTestowy());
    for (const d of [new Date("2027-01-01T22:30:00Z"), J2, J3]) {
      const kolejny = mailerTestowy();
      expect(await uruchomCron(db, d, kolejny)).toEqual({ wyslane: 0, policzone: 0 });
      expect(kolejny.wywolania).toHaveLength(0);
    }
  });

  it("pominięty 1. dzień - 2. dnia otwarcie wychodzi raz", async () => {
    const mailer = mailerTestowy();
    expect((await uruchomCron(db, J2, mailer)).wyslane).toBe(15);
    expect(mailer.paczki).toHaveLength(1);
    const trzeci = mailerTestowy();
    await uruchomCron(db, J3, trzeci);
    expect(trzeci.wywolania).toHaveLength(0);
  });

  it("bez poczty nic nie zajmuje - późniejsze uruchomienie z pocztą wysyła", async () => {
    expect(await uruchomCron(db, J1, null)).toEqual({ wyslane: 0, policzone: 0 });
    expect(await wysylki()).toHaveLength(0);

    const mailer = mailerTestowy();
    expect((await uruchomCron(db, J1, mailer)).wyslane).toBe(15);
    expect(mailer.paczki).toHaveLength(1);
  });

  it("wyjątek poczty zwalnia sloty projektów z tej paczki; kolejny dzień dosyła", async () => {
    const blad = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await uruchomCron(db, J1, mailerTestowy(() => true))).toEqual({ wyslane: 0, policzone: 0 });
    expect(blad).toHaveBeenCalled();
    expect(String(blad.mock.calls[0][0])).toMatch(/^\[sm\]/);
    expect(await wysylki()).toHaveLength(0);

    const drugi = mailerTestowy();
    await uruchomCron(db, J2, drugi);
    expect(adresy(drugi.paczki.flat())).toEqual(WSZYSCY);
  });

  it("przy kilku paczkach błąd jednej zwalnia tylko jej projekty", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    // Paczki po 10: Mosty (9) w pierwszej, Dni Adaptacyjne (6) w drugiej - całe projekty w jednej paczce.
    const pierwszy = mailerTestowy((n) => n === 1);
    const wynik = await uruchomCron(db, J1, pierwszy, { rozmiarPaczki: 10 });

    expect(pierwszy.wywolania.map((w) => w.maile.length)).toEqual([9, 6]);
    expect(adresy(pierwszy.paczki[0])).toEqual([...DNI_ADAPTACYJNE].sort());
    expect(wynik.wyslane).toBe(6);
    expect(await sloty("otwarcie")).toEqual([ids.dniAdaptacyjne.projektId]);

    const drugi = mailerTestowy();
    await uruchomCron(db, J2, drugi, { rozmiarPaczki: 10 });
    expect(adresy(drugi.paczki.flat())).toEqual([...MOSTY].sort());
  });

  it("projekt większy niż paczka - dzielony na kolejne paczki, każda w limicie", async () => {
    const mailer = mailerTestowy();
    await uruchomCron(db, J1, mailer, { rozmiarPaczki: 5 });
    expect(mailer.paczki.every((p) => p.length <= 5)).toBe(true);
    expect(adresy(mailer.paczki.flat())).toEqual(WSZYSCY);
  });

  it("błąd bazy w jednym projekcie nie zatrzymuje reszty", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const daId = ids.dniAdaptacyjne.projektId;
    const zepsuta: Db = {
      query: async (sql, params) => {
        if (/from sm_formularze/.test(sql) && params?.includes(daId)) throw new Error("połączenie zerwane");
        return db.query(sql, params);
      },
      transaction: (fn) => db.transaction(fn),
    };

    const mailer = mailerTestowy();
    expect((await uruchomCron(zepsuta, J1, mailer)).wyslane).toBe(9);
    expect(adresy(mailer.paczki.flat())).toEqual([...MOSTY].sort());
    expect(await sloty("otwarcie")).toEqual([ids.mosty.projektId]);

    const naprawiona = mailerTestowy();
    await uruchomCron(db, J2, naprawiona);
    expect(adresy(naprawiona.paczki.flat())).toEqual([...DNI_ADAPTACYJNE].sort());
  });
});

describe("uruchomCron - limit czasu", () => {
  it("limit czasu żądania: 240 s, a blisko końca - tyle, ile zostało minus zapas", async () => {
    const bezLimitu = mailerTestowy();
    await uruchomCron(db, J1, bezLimitu, { koniec: 300_000, zegar: () => 0 });
    expect(bezLimitu.wywolania[0].limitCzasuMs).toBe(240_000);

    await db.query("truncate table sm_wysylki");
    const blisko = mailerTestowy();
    await uruchomCron(db, J1, blisko, { koniec: 300_000, zegar: () => 200_000 });
    expect(blisko.wywolania[0].limitCzasuMs).toBe(70_000);
  });

  it("za mało czasu na start - nic nie zajmuje, nie wysyła, nie liczy", async () => {
    const mailer = mailerTestowy();
    expect(await uruchomCron(db, J1, mailer, { koniec: 300_000, zegar: () => 290_000 })).toEqual({ wyslane: 0, policzone: 0 });
    expect(await uruchomCron(db, J6, mailer, { koniec: 300_000, zegar: () => 290_000 })).toEqual({ wyslane: 0, policzone: 0 });
    expect(mailer.wywolania).toHaveLength(0);
    expect(await wysylki()).toHaveLength(0);
  });

  it("czas skończył się po pierwszej paczce - niewysłane projekty wracają na kolejny dzień", async () => {
    let teraz = 0;
    const mailer = mailerTestowy(undefined, () => {
      teraz += 250_000;
    });
    const wynik = await uruchomCron(db, J1, mailer, { koniec: 300_000, zegar: () => teraz, rozmiarPaczki: 10 });

    expect(mailer.wywolania).toHaveLength(1);
    expect(wynik.wyslane).toBe(9);
    expect(await sloty("otwarcie")).toEqual([ids.mosty.projektId]);

    const nastepny = mailerTestowy();
    await uruchomCron(db, J2, nastepny);
    expect(adresy(nastepny.paczki.flat())).toEqual([...DNI_ADAPTACYJNE].sort());
  });
});

describe("uruchomCron - przypomnienie (4-5. dnia)", () => {
  it("tylko do osób bez formularza; projekt, w którym wszyscy oddali, bez maili", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    await team1MostowOddaje();

    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J4, mailer);

    expect(mailer.paczki).toHaveLength(1);
    expect(adresy(mailer.paczki[0])).toEqual(MOSTY.filter((a) => a !== "team1@samorzad.ue.wroc.pl").sort());
    expect(mailer.paczki[0][0].temat).toMatch(/^Przypomnienie/);
    expect(wynik).toEqual({ wyslane: 8, policzone: 0 });
    expect((await sloty("przypomnienie")).sort()).toEqual([ids.mosty.projektId, ids.dniAdaptacyjne.projektId].sort());

    // 5. dnia po wysłanym przypomnieniu - już nic.
    const piaty = mailerTestowy();
    expect(await uruchomCron(db, J5, piaty)).toEqual({ wyslane: 0, policzone: 0 });
    expect(piaty.wywolania).toHaveLength(0);
  });

  it("pominięty 4. dzień - 5. dnia przypomnienie wychodzi", async () => {
    const mailer = mailerTestowy();
    expect((await uruchomCron(db, J5, mailer)).wyslane).toBe(15);
    expect(mailer.paczki[0][0].temat).toMatch(/^Przypomnienie/);
  });

  it("bez poczty slot przypomnienia nie jest zajęty", async () => {
    await uruchomCron(db, J4, null);
    expect(await wysylki()).toHaveLength(0);
    const mailer = mailerTestowy();
    await uruchomCron(db, J4, mailer);
    expect(adresy(mailer.paczki.flat())).toEqual(WSZYSCY);
  });
});

describe("uruchomCron - wyniki (od 6. dnia)", () => {
  it("6. dnia liczy wyniki i wysyła jedną paczkę do projektowca, KG i Wicekoordynatora", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J6, mailer);

    expect(wynik.policzone).toBe(2);
    expect(await liczbaWynikow(ids.dniAdaptacyjne.projektId, "2026-12")).toBeGreaterThan(0);
    expect(await liczbaWynikow(ids.mosty.projektId, "2026-12")).toBeGreaterThan(0);

    const [kgDa] = await db.query<{ wynik: string }>(
      "select wynik from sm_wyniki where projekt_id = $1 and miesiac = '2026-12' and czlonek_id = $2",
      [ids.dniAdaptacyjne.projektId, ids.dniAdaptacyjne.kg],
    );
    expect(Number(kgDa.wynik)).toBe(21.76);

    const przeliczenia = await db.query<{ kto: string }>("select kto from sm_przeliczenia");
    expect(przeliczenia.map((p) => p.kto)).toEqual(["cron", "cron"]);

    expect(mailer.paczki).toHaveLength(1);
    const paczka = mailer.paczki[0];
    expect(adresy(paczka)).toEqual(
      ["da.kg@samorzad.ue.wroc.pl", "da.wice@samorzad.ue.wroc.pl", "kg@samorzad.ue.wroc.pl", PROJEKTOWIEC, PROJEKTOWIEC, "wice@samorzad.ue.wroc.pl"].sort(),
    );
    const daId = ids.dniAdaptacyjne.projektId;
    const mostyId = ids.mosty.projektId;
    const linkiProjektowca = paczka.filter((m) => m.do === PROJEKTOWIEC).map((m) => m.link).sort();
    expect(linkiProjektowca).toEqual(
      [
        `https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/system-motywacyjny/${daId}?m=2026-12`,
        `https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/system-motywacyjny/${mostyId}?m=2026-12`,
      ].sort(),
    );
    expect(paczka.find((m) => m.do === "da.kg@samorzad.ue.wroc.pl")?.link).toBe(
      `https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny/${daId}/wyniki?m=2026-12`,
    );
    expect(paczka.find((m) => m.do === "da.wice@samorzad.ue.wroc.pl")?.link).toBe(
      `https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny/${daId}/wyniki?m=2026-12`,
    );
    expect(wynik.wyslane).toBe(6);
  });

  it("drugie uruchomienie po wynikach nie liczy ani nie wysyła drugi raz", async () => {
    await uruchomCron(db, J6, mailerTestowy());
    const drugi = mailerTestowy();
    expect(await uruchomCron(db, J7, drugi)).toEqual({ wyslane: 0, policzone: 0 });
    expect(drugi.wywolania).toHaveLength(0);
    expect(await db.query("select * from sm_przeliczenia")).toHaveLength(2);
  });

  it("pominięty 6. dzień - wyniki liczą się przy uruchomieniu 7.", async () => {
    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J7, mailer);
    expect(wynik.policzone).toBe(2);
    expect(await liczbaWynikow(ids.mosty.projektId, "2026-12")).toBeGreaterThan(0);
    expect(mailer.paczki.flat()).toHaveLength(6);
  });

  it("bez poczty wyniki i tak się liczą (slot wyników zajęty, maili później nie ma)", async () => {
    expect(await uruchomCron(db, J6, null)).toEqual({ wyslane: 0, policzone: 2 });
    expect(await liczbaWynikow(ids.mosty.projektId, "2026-12")).toBeGreaterThan(0);
    expect((await wysylki()).map((w) => w.rodzaj)).toEqual(["wyniki", "wyniki"]);

    const pozniej = mailerTestowy();
    expect(await uruchomCron(db, J7, pozniej)).toEqual({ wyslane: 0, policzone: 0 });
    expect(pozniej.wywolania).toHaveLength(0);
  });

  it("wyjątek poczty przy wynikach nie cofa policzonych wyników", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const wynik = await uruchomCron(db, J6, mailerTestowy(() => true));
    expect(wynik).toEqual({ wyslane: 0, policzone: 2 });
    expect(await liczbaWynikow(ids.mosty.projektId, "2026-12")).toBeGreaterThan(0);

    // Kolejny dzień nie przelicza od nowa.
    expect((await uruchomCron(db, J7, mailerTestowy())).policzone).toBe(0);
    expect(await db.query("select * from sm_przeliczenia")).toHaveLength(2);
  });

  it("wyniki nigdy w trakcie okna (1-5) - cron nic nie liczy", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    for (const d of [J1, J2, J3, J4, J5]) {
      expect((await uruchomCron(db, d, mailerTestowy())).policzone).toBe(0);
    }
    // Ostatnia minuta okna (5 stycznia 23:59 w Warszawie) - też nie.
    expect((await uruchomCron(db, new Date("2027-01-05T22:59:00Z"), mailerTestowy())).policzone).toBe(0);
    expect(await db.query("select * from sm_wyniki")).toHaveLength(0);
    expect(await db.query("select * from sm_przeliczenia")).toHaveLength(0);
    expect((await wysylki()).map((w) => w.rodzaj)).not.toContain("wyniki");
  });
});

describe("uruchomCron - miesiące projektu", () => {
  it("projekt po miesiącu finałowym - nic (Dni Adaptacyjne kończą się w grudniu)", async () => {
    const mailer = mailerTestowy();
    // 6 lutego 2027: wyniki za styczeń - tylko Mosty Ekonomiczne.
    const wynik = await uruchomCron(db, dzien("2027-02-06"), mailer);
    expect(wynik.policzone).toBe(1);
    expect(await liczbaWynikow(ids.dniAdaptacyjne.projektId, "2027-01")).toBe(0);
    expect(await liczbaWynikow(ids.mosty.projektId, "2027-01")).toBeGreaterThan(0);
    expect(mailer.paczki.flat().some((m) => m.do.startsWith("da."))).toBe(false);

    const otwarcieLutego = mailerTestowy();
    await uruchomCron(db, dzien("2027-02-01"), otwarcieLutego);
    expect(otwarcieLutego.paczki).toHaveLength(1);
    expect(adresy(otwarcieLutego.paczki[0])).toEqual([...MOSTY].sort());
  });

  it("po końcu wszystkich projektów - zero akcji", async () => {
    const mailer = mailerTestowy();
    // 6 maja 2027: wyniki za kwiecień - Mosty skończyły się w marcu.
    expect(await uruchomCron(db, dzien("2027-05-06"), mailer)).toEqual({ wyslane: 0, policzone: 0 });
    expect(await uruchomCron(db, dzien("2027-05-01"), mailer)).toEqual({ wyslane: 0, policzone: 0 });
    expect(mailer.wywolania).toHaveLength(0);
    expect(await wysylki()).toHaveLength(0);
  });
});

describe("autoryzujCron", () => {
  it("bez sekretu w środowisku - zawsze odmowa", () => {
    expect(autoryzujCron("Bearer cokolwiek", undefined)).toBe(false);
    expect(autoryzujCron("Bearer ", "")).toBe(false);
    expect(autoryzujCron("Bearer undefined", undefined)).toBe(false);
  });

  it("zły albo brakujący nagłówek - odmowa", () => {
    expect(autoryzujCron(null, "tajny-sekret")).toBe(false);
    expect(autoryzujCron("", "tajny-sekret")).toBe(false);
    expect(autoryzujCron("Bearer inny-sekret", "tajny-sekret")).toBe(false);
    expect(autoryzujCron("tajny-sekret", "tajny-sekret")).toBe(false);
    expect(autoryzujCron("Bearer tajny-sekret ", "tajny-sekret")).toBe(false);
    expect(autoryzujCron("Basic tajny-sekret", "tajny-sekret")).toBe(false);
  });

  it("zgodny nagłówek Bearer - zgoda", () => {
    expect(autoryzujCron("Bearer tajny-sekret", "tajny-sekret")).toBe(true);
  });
});
