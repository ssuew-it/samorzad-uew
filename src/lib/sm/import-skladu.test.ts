import { describe, expect, it } from "vitest";
import { parsujSklad } from "./import-skladu";

describe("parsujSklad - skład wklejony z arkusza", () => {
  it("czyta wiersze rozdzielone tabulatorem (kopiowanie z Excela) i pomija nagłówek", () => {
    const tekst = [
      "E-mail\tImię i nazwisko\tFunkcja\tPion\tOd\tDo",
      "Anna.K@samorzad.ue.wroc.pl\tAnna Kowalska\tKoordynatorka\t\t\t",
      "jan@samorzad.ue.wroc.pl\tJan Nowak\tCzłonek Zarządu\tFinanse\t2026-12\t2027-02",
      "ola@samorzad.ue.wroc.pl\tOla Wiśniewska\tTeam\tFinanse\t01.2027\t",
    ].join("\n");
    const wiersze = parsujSklad(tekst, "2026-11");
    expect(wiersze).toHaveLength(3);
    expect(wiersze[0]).toEqual({
      nr: 2,
      dane: { email: "anna.k@samorzad.ue.wroc.pl", imieNazwisko: "Anna Kowalska", funkcja: "kg", pion: null, odMiesiaca: "2026-11", doMiesiaca: null },
    });
    expect(wiersze[1].dane).toMatchObject({ funkcja: "cz", pion: "Finanse", odMiesiaca: "2026-12", doMiesiaca: "2027-02" });
    expect(wiersze[2].dane).toMatchObject({ funkcja: "team", odMiesiaca: "2027-01", doMiesiaca: null });
  });

  it("przyjmuje też średnik i przecinek oraz skróty funkcji", () => {
    const wiersze = parsujSklad("a@samorzad.ue.wroc.pl;A A;wice;;;\nb@samorzad.ue.wroc.pl,B B,zewnętrzny,,,", "2026-11");
    expect(wiersze.map((w) => w.dane?.funkcja)).toEqual(["wice", "zewnetrzny"]);
  });

  it("opisuje błędy wiersza zamiast go przyjąć", () => {
    const wiersze = parsujSklad(
      [
        "x@gmail.com\tX\tTeam\tFinanse",
        "y@samorzad.ue.wroc.pl\t\tTeam\tFinanse",
        "z@samorzad.ue.wroc.pl\tZ Z\tprezes\tFinanse",
        "t@samorzad.ue.wroc.pl\tT T\tTeam\t",
        "m@samorzad.ue.wroc.pl\tM M\tKG\t\t13.2026",
        "k@samorzad.ue.wroc.pl\tK K\tKG\t\t2027-02\t2027-01",
      ].join("\n"),
      "2026-11",
    );
    expect(wiersze.map((w) => w.blad)).toEqual([
      "adres spoza domeny @samorzad.ue.wroc.pl",
      "brak imienia i nazwiska",
      "nieznana funkcja „prezes”",
      "brak pionu (potrzebny dla Członka Zarządu i Teamu)",
      "zły miesiąc „13.2026”",
      "koniec okresu przed początkiem",
    ]);
  });

  it("pomija puste wiersze", () => {
    expect(parsujSklad("\n\n  \n", "2026-11")).toEqual([]);
  });
});
