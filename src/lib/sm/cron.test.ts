import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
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
const J4 = dzien("2027-01-04");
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

/** Mailer w pamięci: każda paczka zapamiętana; `rzuca(n)` - wyjątek przy n-tym wywołaniu (od 1) albo zawsze. */
function mailerTestowy(rzuca?: (wywolanie: number) => boolean): Mailer & { paczki: Mail[][] } {
  const paczki: Mail[][] = [];
  let wywolania = 0;
  return {
    paczki,
    async wyslij(maile) {
      wywolania += 1;
      if (rzuca?.(wywolania)) throw new Error("Apps Script nie odpowiada");
      paczki.push(maile);
      return { wyslane: maile.length, bledy: [] };
    },
  };
}

const adresy = (paczka: Mail[]) => paczka.map((m) => m.do).sort();
const paczkaDla = (paczki: Mail[][], adres: string) => paczki.find((p) => p.some((m) => m.do === adres));

async function wysylki(): Promise<{ projekt_id: string; miesiac: string; rodzaj: string }[]> {
  return db.query("select projekt_id, miesiac, rodzaj from sm_wysylki order by rodzaj, projekt_id");
}

async function liczbaWynikow(projektId: string, m: string): Promise<number> {
  const [w] = await db.query<{ n: number }>("select count(*)::int as n from sm_wyniki where projekt_id = $1 and miesiac = $2", [
    projektId,
    m,
  ]);
  return w.n;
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

describe("uruchomCron - otwarcie okna (1. dnia)", () => {
  it("wysyła mail do wszystkich oceniających, jedna paczka na projekt", async () => {
    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J1, mailer);

    expect(mailer.paczki).toHaveLength(2);
    expect(adresy(paczkaDla(mailer.paczki, "kg@samorzad.ue.wroc.pl")!)).toEqual([...MOSTY].sort());
    expect(adresy(paczkaDla(mailer.paczki, "da.kg@samorzad.ue.wroc.pl")!)).toEqual([...DNI_ADAPTACYJNE].sort());
    for (const mail of mailer.paczki.flat()) {
      expect(mail.temat).toContain("grudzień 2026");
      expect(mail.link).toBe("https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny");
    }
    expect(wynik).toEqual({ wyslane: 15, policzone: 0 });
    expect((await wysylki()).map((w) => `${w.rodzaj}:${w.miesiac}`)).toEqual(["otwarcie:2026-12", "otwarcie:2026-12"]);
  });

  it("drugie uruchomienie tego samego dnia nie wysyła nic nowego", async () => {
    await uruchomCron(db, J1, mailerTestowy());
    const drugi = mailerTestowy();
    expect(await uruchomCron(db, new Date("2027-01-01T22:30:00Z"), drugi)).toEqual({ wyslane: 0, policzone: 0 });
    expect(drugi.paczki).toHaveLength(0);
  });

  it("bez poczty nic nie zajmuje - późniejsze uruchomienie z pocztą tego samego dnia wysyła", async () => {
    expect(await uruchomCron(db, J1, null)).toEqual({ wyslane: 0, policzone: 0 });
    expect(await wysylki()).toHaveLength(0);

    const mailer = mailerTestowy();
    expect((await uruchomCron(db, J1, mailer)).wyslane).toBe(15);
    expect(mailer.paczki).toHaveLength(2);
  });

  it("wyjątek poczty zwalnia slot i nie blokuje innych projektów; kolejne uruchomienie dosyła", async () => {
    const blad = vi.spyOn(console, "error").mockImplementation(() => {});
    const pierwszy = mailerTestowy((n) => n === 1);
    const wynik = await uruchomCron(db, J1, pierwszy);

    expect(blad).toHaveBeenCalled();
    expect(String(blad.mock.calls[0][0])).toMatch(/^\[sm\]/);
    expect(pierwszy.paczki).toHaveLength(1);
    expect(wynik.wyslane).toBe(pierwszy.paczki[0].length);
    expect(await wysylki()).toHaveLength(1);

    const drugi = mailerTestowy();
    await uruchomCron(db, J1, drugi);
    expect(drugi.paczki).toHaveLength(1);
    expect(adresy(drugi.paczki[0])).not.toEqual(adresy(pierwszy.paczki[0]));
    expect(await wysylki()).toHaveLength(2);
  });

  it("poczta zawsze rzuca - nic nie zostaje zajęte", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await uruchomCron(db, J1, mailerTestowy(() => true))).toEqual({ wyslane: 0, policzone: 0 });
    expect(await wysylki()).toHaveLength(0);
  });
});

describe("uruchomCron - przypomnienie (4. dnia)", () => {
  it("tylko do osób bez formularza; projekt, w którym wszyscy oddali, bez maila", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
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

    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J4, mailer);

    expect(mailer.paczki).toHaveLength(1);
    expect(adresy(mailer.paczki[0])).toEqual(MOSTY.filter((a) => a !== "team1@samorzad.ue.wroc.pl").sort());
    expect(mailer.paczki[0][0].temat).toMatch(/^Przypomnienie/);
    expect(wynik).toEqual({ wyslane: 8, policzone: 0 });

    // Drugie uruchomienie 4. dnia - już nic.
    const drugi = mailerTestowy();
    await uruchomCron(db, J4, drugi);
    expect(drugi.paczki).toHaveLength(0);
  });

  it("bez poczty slot przypomnienia nie jest zajęty", async () => {
    await uruchomCron(db, J4, null);
    expect(await wysylki()).toHaveLength(0);
    const mailer = mailerTestowy();
    await uruchomCron(db, J4, mailer);
    expect(mailer.paczki).toHaveLength(2);
  });
});

describe("uruchomCron - wyniki (od 6. dnia)", () => {
  it("6. dnia liczy wyniki i wysyła mail do projektowca i KG", async () => {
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

    expect(mailer.paczki).toHaveLength(2);
    const da = paczkaDla(mailer.paczki, "da.kg@samorzad.ue.wroc.pl")!;
    expect(adresy(da)).toEqual(["da.kg@samorzad.ue.wroc.pl", PROJEKTOWIEC]);
    const daId = ids.dniAdaptacyjne.projektId;
    expect(da.find((m) => m.do === PROJEKTOWIEC)?.link).toBe(
      `https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/system-motywacyjny/${daId}?m=2026-12`,
    );
    expect(da.find((m) => m.do === "da.kg@samorzad.ue.wroc.pl")?.link).toBe(
      `https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny/${daId}/wyniki?m=2026-12`,
    );
    expect(adresy(paczkaDla(mailer.paczki, "kg@samorzad.ue.wroc.pl")!)).toEqual(["kg@samorzad.ue.wroc.pl", PROJEKTOWIEC]);
    expect(wynik.wyslane).toBe(4);
  });

  it("drugie uruchomienie po wynikach nie liczy ani nie wysyła drugi raz", async () => {
    await uruchomCron(db, J6, mailerTestowy());
    const drugi = mailerTestowy();
    expect(await uruchomCron(db, J7, drugi)).toEqual({ wyslane: 0, policzone: 0 });
    expect(drugi.paczki).toHaveLength(0);
    expect(await db.query("select * from sm_przeliczenia")).toHaveLength(2);
  });

  it("pominięty 6. dzień - wyniki liczą się przy uruchomieniu 7.", async () => {
    const mailer = mailerTestowy();
    const wynik = await uruchomCron(db, J7, mailer);
    expect(wynik.policzone).toBe(2);
    expect(await liczbaWynikow(ids.mosty.projektId, "2026-12")).toBeGreaterThan(0);
    expect(mailer.paczki).toHaveLength(2);
  });

  it("bez poczty wyniki i tak się liczą (slot wyników zajęty, maili później nie ma)", async () => {
    expect(await uruchomCron(db, J6, null)).toEqual({ wyslane: 0, policzone: 2 });
    expect(await liczbaWynikow(ids.mosty.projektId, "2026-12")).toBeGreaterThan(0);
    expect((await wysylki()).map((w) => w.rodzaj)).toEqual(["wyniki", "wyniki"]);

    const pozniej = mailerTestowy();
    expect(await uruchomCron(db, J7, pozniej)).toEqual({ wyslane: 0, policzone: 0 });
    expect(pozniej.paczki).toHaveLength(0);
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
    for (const d of ["2027-01-01", "2027-01-02", "2027-01-03", "2027-01-04", "2027-01-05"]) {
      expect((await uruchomCron(db, dzien(d), mailerTestowy())).policzone).toBe(0);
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
    expect(mailer.paczki).toHaveLength(0);
    expect(await wysylki()).toHaveLength(0);
  });

  it("dni bez akcji (2., 3., 5.) - nic się nie dzieje", async () => {
    const mailer = mailerTestowy();
    for (const d of ["2027-01-02", "2027-01-03", "2027-01-05"]) {
      expect(await uruchomCron(db, dzien(d), mailer)).toEqual({ wyslane: 0, policzone: 0 });
    }
    expect(mailer.paczki).toHaveLength(0);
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
