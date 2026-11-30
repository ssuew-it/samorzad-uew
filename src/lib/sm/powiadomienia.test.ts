import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIMIT_PACZKI, mailerSm, mailOtwarcie, mailPrzypomnienie, mailWyniki, type Mail } from "./powiadomienia";

const PROJEKT_ID = "11111111-2222-4333-8444-555555555555";
const DLUGIE_MYSLNIKI = /[–—]/;

function sprawdzWspolne(mail: Mail) {
  expect(mail.link.startsWith("https://samorzad.ue.wroc.pl/pl/")).toBe(true);
  expect(mail.temat).not.toMatch(DLUGIE_MYSLNIKI);
  expect(mail.tresc).not.toMatch(DLUGIE_MYSLNIKI);
  expect(mail.temat.length).toBeLessThanOrEqual(200);
  expect(mail.tresc.length).toBeLessThanOrEqual(4000);
}

describe("treści maili", () => {
  it("otwarcie: miesiąc, projekt, termin zamknięcia i link do listy ocen", () => {
    const mail = mailOtwarcie({ do: "team1@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12" });
    sprawdzWspolne(mail);
    expect(mail.do).toBe("team1@samorzad.ue.wroc.pl");
    expect(mail.temat).toContain("grudzień 2026");
    expect(mail.temat).toContain("Mosty Ekonomiczne");
    expect(mail.tresc).toContain("Mosty Ekonomiczne");
    expect(mail.tresc).toContain("5 stycznia 2027, 23:59");
    expect(mail.tresc).toContain("Strefie Działacza");
    expect(mail.link).toBe("https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny");
  });

  it("kara opisana zgodnie z zasadami: średnia 5, nie wynik 5", () => {
    for (const budowniczka of [mailOtwarcie, mailPrzypomnienie]) {
      const mail = budowniczka({ do: "team1@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12" });
      expect(mail.tresc).toContain("każda osoba, którą oceniasz, dostanie od Ciebie 5");
      expect(mail.tresc).toContain("Twoja średnia za ten miesiąc wyniesie 5");
      expect(mail.tresc).not.toMatch(/wynik za ten miesiąc/i);
    }
  });

  it("oceniający z zewnątrz nie ma wyniku - bez zdania o własnej średniej", () => {
    for (const budowniczka of [mailOtwarcie, mailPrzypomnienie]) {
      const mail = budowniczka({
        do: "wiceprzewodniczaca@samorzad.ue.wroc.pl",
        projekt: "Mosty Ekonomiczne",
        miesiac: "2026-12",
        zewnetrzny: true,
      });
      sprawdzWspolne(mail);
      expect(mail.tresc).toContain("każda osoba, którą oceniasz, dostanie od Ciebie 5");
      expect(mail.tresc).not.toMatch(/średni|Twój wynik|Twoja/);
    }
  });

  it("przypomnienie: mówi o braku formularza i o terminie", () => {
    const mail = mailPrzypomnienie({ do: "team1@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12" });
    sprawdzWspolne(mail);
    expect(mail.temat).toMatch(/^Przypomnienie/);
    expect(mail.temat).toContain("grudzień 2026");
    expect(mail.tresc).toContain("5 stycznia 2027, 23:59");
    expect(mail.tresc).toMatch(/formularz/i);
    expect(mail.link).toBe("https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny");
  });

  it("personalizacja: imię w temacie i powitaniu, lista osób do oceny, liczba osób z dobrą odmianą", () => {
    const doOceny = ["Jan Nowak, Koordynator", "Ola Lis, Członek Zarządu, Finanse", "Ewa Kot, Członek Teamu, Finanse"];
    const mail = mailOtwarcie({ do: "anna@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12", imie: "Anna", doOceny });
    sprawdzWspolne(mail);
    expect(mail.temat).toBe("Anna, ocena za grudzień 2026 jest otwarta - Mosty Ekonomiczne");
    expect(mail.powitanie).toBe("Cześć, Anna!");
    expect(mail.lista).toEqual({ naglowek: "Kogo oceniasz w tym miesiącu", pozycje: doOceny });
    expect(mail.tresc).toContain("oceniasz 3 osoby");
    expect(mail.ramka).toContain("5 stycznia 2027, 23:59");
    expect(mail.przycisk).toBe("Wypełnij formularz");

    const odmiana = (n: number) =>
      mailOtwarcie({ do: "a@samorzad.ue.wroc.pl", projekt: "X", miesiac: "2026-12", doOceny: Array.from({ length: n }, () => "Ktoś") }).tresc;
    expect(odmiana(1)).toContain("oceniasz 1 osobę");
    expect(odmiana(5)).toContain("oceniasz 5 osób");
    expect(odmiana(12)).toContain("oceniasz 12 osób");
    expect(odmiana(22)).toContain("oceniasz 22 osoby");

    const przyp = mailPrzypomnienie({ do: "anna@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12", imie: "Anna", doOceny });
    expect(przyp.temat).toMatch(/^Przypomnienie: Anna, czekamy na Twoją ocenę za grudzień 2026/);
    expect(przyp.lista?.pozycje).toEqual(doOceny);
  });

  it("bez imienia i listy - mail bez powitania i listy (np. dawny skład bez danych)", () => {
    const mail = mailOtwarcie({ do: "team1@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12" });
    expect(mail.powitanie).toBeUndefined();
    expect(mail.lista).toBeUndefined();
    expect(mail.temat).toMatch(/^Ocena za grudzień 2026/);
  });

  it("wyniki dla projektowca: link do panelu projektu z miesiącem", () => {
    const mail = mailWyniki({
      do: "projektowiec@samorzad.ue.wroc.pl",
      projekt: "Dni Adaptacyjne",
      projektId: PROJEKT_ID,
      miesiac: "2026-12",
      odbiorca: "projektowiec",
    });
    sprawdzWspolne(mail);
    expect(mail.temat).toContain("Wyniki za grudzień 2026");
    expect(mail.temat).toContain("Dni Adaptacyjne");
    expect(mail.link).toBe(`https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/system-motywacyjny/${PROJEKT_ID}?m=2026-12`);
  });

  it("wyniki dla KG: link do widoku KG z miesiącem", () => {
    const mail = mailWyniki({
      do: "da.kg@samorzad.ue.wroc.pl",
      projekt: "Dni Adaptacyjne",
      projektId: PROJEKT_ID,
      miesiac: "2026-12",
      odbiorca: "kg",
    });
    sprawdzWspolne(mail);
    expect(mail.temat).toContain("Wyniki za grudzień 2026");
    expect(mail.tresc).toContain("Strefie Działacza");
    expect(mail.link).toBe(`https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny/${PROJEKT_ID}/wyniki?m=2026-12`);
  });
});

describe("mailerSm", () => {
  const fetchMock = vi.fn();
  let limitCzasu: ReturnType<typeof vi.spyOn>;
  const maile: Mail[] = [
    mailOtwarcie({ do: "team1@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12" }),
    mailOtwarcie({ do: "team2@samorzad.ue.wroc.pl", projekt: "Mosty Ekonomiczne", miesiac: "2026-12" }),
  ];

  beforeEach(() => {
    vi.stubEnv("SM_APPS_SCRIPT_URL", "https://example.test/exec");
    vi.stubEnv("SM_APPS_SCRIPT_SECRET", "sekret-testowy");
    vi.stubGlobal("fetch", fetchMock);
    limitCzasu = vi.spyOn(AbortSignal, "timeout");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetAllMocks();
  });

  it("bez adresu albo sekretu skryptu nie ma poczty (null)", () => {
    vi.stubEnv("SM_APPS_SCRIPT_URL", "");
    expect(mailerSm()).toBeNull();
    vi.stubEnv("SM_APPS_SCRIPT_URL", "https://example.test/exec");
    vi.stubEnv("SM_APPS_SCRIPT_SECRET", "");
    expect(mailerSm()).toBeNull();
  });

  it("wysyła całą paczkę jednym żądaniem POST z sekretem i zwraca wynik skryptu", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true, wyslane: 2, bledy: [] }));
    const mailer = mailerSm();
    expect(mailer).not.toBeNull();

    expect(await mailer!.wyslij(maile)).toEqual({ wyslane: 2, bledy: [] });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://example.test/exec");
    expect(init.method).toBe("POST");
    expect(init.cache).toBe("no-store");
    expect(init.signal).toBeInstanceOf(AbortSignal);
    expect(limitCzasu).toHaveBeenLastCalledWith(240_000);
    expect(JSON.parse(init.body as string)).toEqual({ secret: "sekret-testowy", maile });
  });

  it("limit czasu żądania można skrócić (cron blisko końca czasu funkcji)", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true, wyslane: 2, bledy: [] }));
    await mailerSm()!.wyslij(maile, { limitCzasuMs: 70_000 });
    expect(limitCzasu).toHaveBeenLastCalledWith(70_000);
  });

  it("przekazuje błędy pojedynczych maili ze skryptu", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: true, wyslane: 1, bledy: ["team2@samorzad.ue.wroc.pl: limit"] }));
    expect(await mailerSm()!.wyslij(maile)).toEqual({ wyslane: 1, bledy: ["team2@samorzad.ue.wroc.pl: limit"] });
  });

  it("pusta paczka - bez żądania", async () => {
    expect(await mailerSm()!.wyslij([])).toEqual({ wyslane: 0, bledy: [] });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("odrzucony sekret (ok: false) to wyjątek", async () => {
    fetchMock.mockResolvedValue(Response.json({ ok: false, blad: "brak_autoryzacji" }));
    await expect(mailerSm()!.wyslij(maile)).rejects.toThrow(/brak_autoryzacji/);
  });

  it("odpowiedź HTTP z błędem to wyjątek", async () => {
    fetchMock.mockResolvedValue(new Response("Internal error", { status: 500 }));
    await expect(mailerSm()!.wyslij(maile)).rejects.toThrow();
  });

  it("odpowiedź, która nie jest JSON-em (np. strona logowania Google), to wyjątek", async () => {
    fetchMock.mockResolvedValue(new Response("<html>Zaloguj się</html>", { status: 200 }));
    await expect(mailerSm()!.wyslij(maile)).rejects.toThrow(/JSON/);
  });

  it("paczka ponad limit skryptu - wyjątek bez żądania", async () => {
    const zaDuzo = Array.from({ length: LIMIT_PACZKI + 1 }, () => maile[0]);
    await expect(mailerSm()!.wyslij(zaDuzo)).rejects.toThrow();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
