import { describe, expect, it } from "vitest";
import {
  akcjeCrona,
  biezaceOkno,
  miesiaceProjektu,
  nazwaMiesiaca,
  oknoDla,
  ostatniZamknietyMiesiac,
  stanOknaDla,
  wynikiDostepne,
} from "./kalendarz";

describe("kalendarz okien ocen", () => {
  describe("oknoDla", () => {
    it("2026-12: okno otwiera się 1 stycznia 2027 (CET, UTC+1), zamyka 5 stycznia 23:59:59.999", () => {
      const { otwarcie, zamkniecie } = oknoDla("2026-12");
      expect(otwarcie.toISOString()).toBe("2026-12-31T23:00:00.000Z");
      expect(zamkniecie.toISOString()).toBe("2027-01-05T22:59:59.999Z");
    });

    it("2027-03: otwarcie 1 kwietnia już w czasie letnim (CEST, UTC+2)", () => {
      const { otwarcie } = oknoDla("2027-03");
      expect(otwarcie.toISOString()).toBe("2027-03-31T22:00:00.000Z");
    });
  });

  describe("biezaceOkno", () => {
    it("5 stycznia 23:30 w Warszawie (22:30 UTC) - okno jeszcze otwarte, miesiąc oceniany to grudzień", () => {
      expect(biezaceOkno(new Date("2027-01-05T22:30:00Z"))).toEqual({ miesiac: "2026-12", otwarte: true });
    });

    it("6 stycznia 00:30 w Warszawie (23:30 UTC dnia poprzedniego) - okno już zamknięte", () => {
      expect(biezaceOkno(new Date("2027-01-05T23:30:00Z"))).toEqual({ miesiac: "2026-12", otwarte: false });
    });
  });

  describe("akcjeCrona", () => {
    // Otwarcie i przypomnienie mają po kilka dni na nadrobienie pominiętego
    // uruchomienia crona - podwójną wysyłkę blokują sloty sm_wysylki (cron.ts).
    it("1-3 stycznia (Warszawa) -> otwarcie", () => {
      for (const d of ["01", "02", "03"]) {
        expect(akcjeCrona(new Date(`2027-01-${d}T10:00:00Z`))).toEqual(["otwarcie"]);
      }
    });

    it("4-5 stycznia (Warszawa) -> przypomnienie", () => {
      expect(akcjeCrona(new Date("2027-01-04T10:00:00Z"))).toEqual(["przypomnienie"]);
      expect(akcjeCrona(new Date("2027-01-05T10:00:00Z"))).toEqual(["przypomnienie"]);
    });

    it("granice dni liczone w Warszawie: 31 grudnia 23:30 UTC to już 1 stycznia", () => {
      expect(akcjeCrona(new Date("2026-12-31T23:30:00Z"))).toEqual(["otwarcie"]);
      expect(akcjeCrona(new Date("2027-01-05T22:30:00Z"))).toEqual(["przypomnienie"]);
      expect(akcjeCrona(new Date("2027-01-05T23:30:00Z"))).toEqual(["wyniki"]);
    });

    it("6 stycznia (Warszawa) -> wyniki", () => {
      expect(akcjeCrona(new Date("2027-01-06T10:00:00Z"))).toEqual(["wyniki"]);
    });

    it("20 stycznia (Warszawa) -> wyniki", () => {
      expect(akcjeCrona(new Date("2027-01-20T10:00:00Z"))).toEqual(["wyniki"]);
    });
  });

  describe("miesiaceProjektu", () => {
    it("2026-11 do 2027-02 daje 4 miesiące po kolei", () => {
      expect(miesiaceProjektu("2026-11", "2027-02")).toEqual(["2026-11", "2026-12", "2027-01", "2027-02"]);
    });

    it("ten sam miesiąc jako start i koniec daje jeden element", () => {
      expect(miesiaceProjektu("2027-01", "2027-01")).toEqual(["2027-01"]);
    });
  });

  describe("nazwaMiesiaca", () => {
    it("pl: mianownik, małą literą", () => {
      expect(nazwaMiesiaca("2026-12", "pl")).toBe("grudzień 2026");
    });

    it("en", () => {
      expect(nazwaMiesiaca("2026-12", "en")).toBe("December 2026");
    });

    it("pl: styczeń", () => {
      expect(nazwaMiesiaca("2027-01", "pl")).toBe("styczeń 2027");
    });

    it("en: wszystkie 12 miesięcy", () => {
      const oczekiwane = [
        "January 2027",
        "February 2027",
        "March 2027",
        "April 2027",
        "May 2027",
        "June 2027",
        "July 2027",
        "August 2027",
        "September 2027",
        "October 2027",
        "November 2027",
        "December 2027",
      ];
      const otrzymane = oczekiwane.map((_, i) => nazwaMiesiaca(`2027-${String(i + 1).padStart(2, "0")}`, "en"));
      expect(otrzymane).toEqual(oczekiwane);
    });

    it("en: nie zależy od strefy czasowej hosta (regression - bez timeZone: UTC host na zachód od UTC pokazałby poprzedni miesiąc)", () => {
      const oryginalnaStrefa = process.env.TZ;
      process.env.TZ = "America/Los_Angeles";
      try {
        expect(nazwaMiesiaca("2026-12", "en")).toBe("December 2026");
        expect(nazwaMiesiaca("2027-01", "en")).toBe("January 2027");
      } finally {
        process.env.TZ = oryginalnaStrefa;
      }
    });
  });

  describe("stanOknaDla", () => {
    it("grudzień 2026: przed 1 stycznia, otwarte 1-5 stycznia do 23:59:59.999, potem zamknięte", () => {
      expect(stanOknaDla("2026-12", new Date("2026-12-31T23:59:59.999+01:00"))).toBe("przed");
      expect(stanOknaDla("2026-12", new Date("2027-01-01T00:00:00+01:00"))).toBe("otwarte");
      expect(stanOknaDla("2026-12", new Date("2027-01-05T23:59:59.999+01:00"))).toBe("otwarte");
      expect(stanOknaDla("2026-12", new Date("2027-01-06T00:00:00+01:00"))).toBe("zamkniete");
    });
  });

  describe("wynikiDostepne", () => {
    it("dopiero po zamknięciu okna - nie przed nim i nie w trakcie", () => {
      expect(wynikiDostepne("2026-12", new Date("2026-12-20T12:00:00+01:00"))).toBe(false);
      expect(wynikiDostepne("2026-12", new Date("2027-01-03T10:00:00+01:00"))).toBe(false);
      expect(wynikiDostepne("2026-12", new Date("2027-01-05T23:59:59.999+01:00"))).toBe(false);
      expect(wynikiDostepne("2026-12", new Date("2027-01-06T00:00:00+01:00"))).toBe(true);
      expect(wynikiDostepne("2027-01", new Date("2027-01-07T10:00:00+01:00"))).toBe(false);
    });
  });

  describe("ostatniZamknietyMiesiac", () => {
    it("w trakcie okna miesiąc wcześniejszy, po oknie miesiąc bieżącego okna", () => {
      expect(ostatniZamknietyMiesiac(new Date("2027-01-03T10:00:00+01:00"))).toBe("2026-11");
      expect(ostatniZamknietyMiesiac(new Date("2027-01-07T10:00:00+01:00"))).toBe("2026-12");
      expect(ostatniZamknietyMiesiac(new Date("2027-02-02T10:00:00+01:00"))).toBe("2026-12");
    });
  });
});
