import { describe, expect, it } from "vitest";
import { oknoDla } from "./kalendarz";
import { dzienMiesiacTekst, liczba2, liczbaKrotka, liczbaMnoznika, miesiacPo, nastepneOtwarcie, terminTekst } from "./formaty";

describe("formaty dat systemu motywacyjnego", () => {
  it("termin zamknięcia okna w czasie Warszawy, pl i en", () => {
    const { zamkniecie } = oknoDla("2026-12");
    expect(terminTekst(zamkniecie, "pl")).toBe("5 stycznia 2027, 23:59");
    expect(terminTekst(zamkniecie, "en")).toBe("January 5, 2027, 23:59");
  });

  it("następne okno po zamkniętym: 1. dnia kolejnego miesiąca, w dopełniaczu po polsku", () => {
    // 10 stycznia 2027: bieżące okno to ocena za grudzień 2026 (zamknięta).
    const otwarcie = nastepneOtwarcie("2026-12");
    expect(dzienMiesiacTekst(otwarcie, "pl")).toBe("1 lutego");
    expect(dzienMiesiacTekst(otwarcie, "en")).toBe("February 1");
  });

  it("miesiąc po grudniu to styczeń kolejnego roku", () => {
    expect(miesiacPo("2026-12")).toBe("2027-01");
    expect(miesiacPo("2027-01")).toBe("2027-02");
  });

  it("liczby wyników: przecinek po polsku, kropka po angielsku", () => {
    expect(liczba2(21.76, "pl")).toBe("21,76");
    expect(liczba2(6.8, "pl")).toBe("6,80");
    expect(liczba2(24, "en")).toBe("24.00");
    expect(liczbaKrotka(3.2, "pl")).toBe("3,2");
    expect(liczbaKrotka(2.25, "pl")).toBe("2,25");
    expect(liczbaKrotka(2, "pl")).toBe("2");
    expect(liczbaKrotka(1.5, "en")).toBe("1.5");
    expect(liczbaMnoznika(3, "pl")).toBe("3,0");
    expect(liczbaMnoznika(2.25, "pl")).toBe("2,25");
  });
});
