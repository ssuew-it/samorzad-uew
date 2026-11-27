import { describe, expect, it } from "vitest";
import {
  aktywniWMiesiacu,
  kogoOcenia,
  mnoznikDla,
  policzWyniki,
  MNOZNIKI_DOMYSLNE,
  type Czlonek,
  type CzlonekOkres,
  type FormularzOcen,
} from "./zasady";

function czlonek(c: Partial<Czlonek> & { id: string; funkcja: Czlonek["funkcja"] }): Czlonek {
  return {
    email: `${c.id}@samorzad.ue.wroc.pl`,
    imieNazwisko: c.id,
    pion: null,
    ...c,
  };
}

describe("zasady systemu motywacyjnego", () => {
  describe("kogoOcenia", () => {
    const kg = czlonek({ id: "anna", imieNazwisko: "Anna Nowak", funkcja: "kg" });
    const wice = czlonek({ id: "jan", imieNazwisko: "Jan Kowalski", funkcja: "wice" });
    const czLogistyka = czlonek({ id: "ola", imieNazwisko: "Ola Wiśniewska", funkcja: "cz", pion: "Logistyka" });
    const czMarketing = czlonek({ id: "piotr", imieNazwisko: "Piotr Zieliński", funkcja: "cz", pion: "Marketing" });
    const teamLogistyka = czlonek({ id: "kasia", imieNazwisko: "Kasia Dąbrowska", funkcja: "team", pion: "Logistyka" });
    const teamMarketing = czlonek({ id: "tomek", imieNazwisko: "Tomek Lewandowski", funkcja: "team", pion: "Marketing" });
    const zewnetrzny = czlonek({ id: "zofia", imieNazwisko: "Zofia Wójcik", funkcja: "zewnetrzny" });
    const wszyscy = [kg, wice, czLogistyka, czMarketing, teamLogistyka, teamMarketing, zewnetrzny];

    it("KG ocenia wszystkich Wice i CZ, bez Teamu i bez zewnętrznego", () => {
      expect(kogoOcenia(kg, wszyscy)).toEqual([wice, czLogistyka, czMarketing]);
    });

    it("Wice ocenia wszystkich poza sobą i zewnętrznym", () => {
      expect(kogoOcenia(wice, wszyscy)).toEqual([kg, czLogistyka, czMarketing, teamLogistyka, teamMarketing]);
    });

    it("CZ pionu Logistyka ocenia KG, Wice, pozostałych CZ i Team swojego pionu (nie innego)", () => {
      expect(kogoOcenia(czLogistyka, wszyscy)).toEqual([kg, wice, czMarketing, teamLogistyka]);
    });

    it("Team pionu Logistyka ocenia swojego CZ, KG i Wice (nie CZ innego pionu)", () => {
      expect(kogoOcenia(teamLogistyka, wszyscy)).toEqual([kg, wice, czLogistyka]);
    });

    it("zewnętrzny ocenia tylko KG", () => {
      expect(kogoOcenia(zewnetrzny, wszyscy)).toEqual([kg]);
    });

    it("nikt nie ocenia siebie", () => {
      expect(kogoOcenia(kg, wszyscy)).not.toContainEqual(kg);
      expect(kogoOcenia(czLogistyka, wszyscy)).not.toContainEqual(czLogistyka);
      expect(kogoOcenia(teamLogistyka, wszyscy)).not.toContainEqual(teamLogistyka);
    });
  });

  describe("aktywniWMiesiacu", () => {
    it("osoba od 2026-12 do 2027-02 jest aktywna w 2027-01, nie w 2027-03", () => {
      const okresy: CzlonekOkres[] = [
        {
          id: "x",
          email: "x@samorzad.ue.wroc.pl",
          imieNazwisko: "X Y",
          funkcja: "team",
          pion: "Logistyka",
          odMiesiaca: "2026-12",
          doMiesiaca: "2027-02",
        },
      ];
      expect(aktywniWMiesiacu(okresy, "2027-01")).toHaveLength(1);
      expect(aktywniWMiesiacu(okresy, "2027-03")).toHaveLength(0);
    });

    it("awans Team → CZ jako dwa okresy daje w danym miesiącu dokładnie jedną funkcję", () => {
      const okresy: CzlonekOkres[] = [
        {
          id: "x",
          email: "x@samorzad.ue.wroc.pl",
          imieNazwisko: "X Y",
          funkcja: "team",
          pion: "Logistyka",
          odMiesiaca: "2026-12",
          doMiesiaca: "2027-01",
        },
        {
          id: "x",
          email: "x@samorzad.ue.wroc.pl",
          imieNazwisko: "X Y",
          funkcja: "cz",
          pion: "Logistyka",
          odMiesiaca: "2027-02",
          doMiesiaca: null,
        },
      ];
      expect(aktywniWMiesiacu(okresy, "2027-01")).toEqual([
        { id: "x", email: "x@samorzad.ue.wroc.pl", imieNazwisko: "X Y", funkcja: "team", pion: "Logistyka" },
      ]);
      expect(aktywniWMiesiacu(okresy, "2027-02")).toEqual([
        { id: "x", email: "x@samorzad.ue.wroc.pl", imieNazwisko: "X Y", funkcja: "cz", pion: "Logistyka" },
      ]);
    });
  });

  describe("mnoznikDla", () => {
    it("średnie/KG/finałowy = 3.2", () => {
      expect(mnoznikDla("kg", "srednie", true, MNOZNIKI_DOMYSLNE)).toBe(3.2);
    });

    it("duże/CZ/zwykły = 2.5 (grupa zarząd)", () => {
      expect(mnoznikDla("cz", "duze", false, MNOZNIKI_DOMYSLNE)).toBe(2.5);
    });

    it("duże/Wice/zwykły = 2.5 (grupa zarząd)", () => {
      expect(mnoznikDla("wice", "duze", false, MNOZNIKI_DOMYSLNE)).toBe(2.5);
    });

    it("małe/CZ/zwykły = 1.0 (fallback na Team, bo małe nie mają zarządu)", () => {
      expect(mnoznikDla("cz", "male", false, MNOZNIKI_DOMYSLNE)).toBe(1.0);
    });

    it("zewnętrzny nie ma mnożnika", () => {
      expect(mnoznikDla("zewnetrzny", "duze", false, MNOZNIKI_DOMYSLNE)).toBeNull();
    });
  });

  describe("policzWyniki", () => {
    it("przykład z arkusza DA26: KG z ocenami średnio 6.8 w projekcie średnim, miesiąc finałowy → wynik 21.76", () => {
      const kg = czlonek({ id: "anna", imieNazwisko: "Anna Nowak", funkcja: "kg" });
      const wice = czlonek({ id: "jan", imieNazwisko: "Jan Kowalski", funkcja: "wice" });
      const wszyscy = [kg, wice];
      const formularze: FormularzOcen[] = [
        { oceniajacyId: "jan", oceny: { anna: 6.8 }, wyroznienieId: null },
        { oceniajacyId: "anna", oceny: { jan: 7 }, wyroznienieId: null },
      ];
      const wyniki = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: true, polowa: false });
      const annaWynik = wyniki.find((w) => w.czlonekId === "anna");
      expect(annaWynik?.srednia).toBe(6.8);
      expect(annaWynik?.mnoznik).toBe(3.2);
      expect(annaWynik?.wynik).toBe(21.76);
    });

    it("kara: CZ (A), który nie oddał formularza, dostaje wymuszoną średnią 5 i zero punktów nawet gdy ktoś go wyróżnił; jego oceniani dostają od niego zastępczą 5", () => {
      const kg = czlonek({ id: "kinga", imieNazwisko: "Kinga Mazur", funkcja: "kg" });
      const wice = czlonek({ id: "wojtek", imieNazwisko: "Wojtek Nowicki", funkcja: "wice" });
      const czA = czlonek({ id: "aleksandra", imieNazwisko: "Aleksandra Kowal", funkcja: "cz", pion: "Logistyka" });
      const teamB = czlonek({ id: "barbara", imieNazwisko: "Barbara Nowak", funkcja: "team", pion: "Logistyka" });
      const wszyscy = [kg, wice, czA, teamB];

      const formularze: FormularzOcen[] = [
        { oceniajacyId: "kinga", oceny: { wojtek: 8, aleksandra: 8 }, wyroznienieId: null },
        { oceniajacyId: "wojtek", oceny: { kinga: 9, aleksandra: 9, barbara: 9 }, wyroznienieId: "aleksandra" },
        { oceniajacyId: "barbara", oceny: { kinga: 6, wojtek: 6, aleksandra: 6 }, wyroznienieId: null },
        // aleksandra (A) nie oddała formularza
      ];

      const wyniki = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: false, polowa: false });
      const aWynik = wyniki.find((w) => w.czlonekId === "aleksandra");
      const bWynik = wyniki.find((w) => w.czlonekId === "barbara");

      expect(aWynik?.srednia).toBe(5);
      expect(aWynik?.ukarany).toBe(true);
      expect(aWynik?.punktyDodatkowe).toBe(0);
      expect(bWynik?.srednia).toBe(7);
      expect(bWynik?.liczbaOcen).toBe(2);
    });

    it("wyróżnienia się sumują: osoba wyróżniona przez dwie osoby ma punktyDodatkowe 4", () => {
      const kg = czlonek({ id: "kg", imieNazwisko: "K G", funkcja: "kg" });
      const wice1 = czlonek({ id: "w1", imieNazwisko: "W Jeden", funkcja: "wice" });
      const wice2 = czlonek({ id: "w2", imieNazwisko: "W Dwa", funkcja: "wice" });
      const czC = czlonek({ id: "c", imieNazwisko: "C Trzy", funkcja: "cz", pion: "Logistyka" });
      const wszyscy = [kg, wice1, wice2, czC];

      const formularze: FormularzOcen[] = [
        { oceniajacyId: "kg", oceny: { w1: 7, w2: 7, c: 7 }, wyroznienieId: "c" },
        { oceniajacyId: "w1", oceny: { kg: 7, w2: 7, c: 7 }, wyroznienieId: "c" },
        { oceniajacyId: "w2", oceny: { kg: 7, w1: 7, c: 7 }, wyroznienieId: null },
        { oceniajacyId: "c", oceny: { kg: 7, w1: 7, w2: 7 }, wyroznienieId: null },
      ];

      const wyniki = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: false, polowa: false });
      const cWynik = wyniki.find((w) => w.czlonekId === "c");
      expect(cWynik?.srednia).toBe(7);
      expect(cWynik?.punktyDodatkowe).toBe(4);
      // mnoznik duże... tu: srednie/zarzad/zwykly = 1.5
      expect(cWynik?.mnoznik).toBe(1.5);
      expect(cWynik?.wynik).toBe(16.5); // (7 + 4) * 1.5
    });

    it("polowa: true → wynik razy 0.5", () => {
      const kg = czlonek({ id: "kg", imieNazwisko: "K G", funkcja: "kg" });
      const wice = czlonek({ id: "w", imieNazwisko: "W", funkcja: "wice" });
      const wszyscy = [kg, wice];
      const formularze: FormularzOcen[] = [
        { oceniajacyId: "w", oceny: { kg: 7, kg2: 0 }, wyroznienieId: null },
        { oceniajacyId: "kg", oceny: { w: 7 }, wyroznienieId: null },
      ];
      const bezPolowy = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: false, polowa: false });
      const zPolowa = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: false, polowa: true });
      const bez = bezPolowy.find((w) => w.czlonekId === "kg");
      const z = zPolowa.find((w) => w.czlonekId === "kg");
      expect(bez?.wynik).toBe((bez!.wynik as number));
      expect(z?.wynik).toBe(Math.round((bez!.wynik as number) * 0.5 * 100) / 100);
      expect(z?.polowa).toBe(true);
    });

    it("osoba, której nikt nie ma oceniać, ma srednia null, wynik null i liczbaOcen 0", () => {
      const kg = czlonek({ id: "kg", imieNazwisko: "K G", funkcja: "kg" });
      const zewnetrzny = czlonek({ id: "z", imieNazwisko: "Z Z", funkcja: "zewnetrzny" });
      const wszyscy = [kg, zewnetrzny];
      const formularze: FormularzOcen[] = [{ oceniajacyId: "z", oceny: { kg: 8 }, wyroznienieId: null }];
      const wyniki = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: false, polowa: false });
      const zWynik = wyniki.find((w) => w.czlonekId === "z");
      expect(zWynik?.srednia).toBeNull();
      expect(zWynik?.wynik).toBeNull();
      expect(zWynik?.liczbaOcen).toBe(0);
    });

    it("zaokrągla średnią i wynik do 2 miejsc po przecinku", () => {
      const kg = czlonek({ id: "kg", imieNazwisko: "K G", funkcja: "kg" });
      const w1 = czlonek({ id: "w1", imieNazwisko: "W Jeden", funkcja: "wice" });
      const w2 = czlonek({ id: "w2", imieNazwisko: "W Dwa", funkcja: "wice" });
      const w3 = czlonek({ id: "w3", imieNazwisko: "W Trzy", funkcja: "wice" });
      const wszyscy = [kg, w1, w2, w3];
      const formularze: FormularzOcen[] = [
        { oceniajacyId: "w1", oceny: { kg: 7 }, wyroznienieId: null },
        { oceniajacyId: "w2", oceny: { kg: 7 }, wyroznienieId: null },
        { oceniajacyId: "w3", oceny: { kg: 8 }, wyroznienieId: null },
        { oceniajacyId: "kg", oceny: { w1: 1, w2: 1, w3: 1 }, wyroznienieId: null },
      ];
      // srednie/kg/zwykly = 1.6
      const wyniki = policzWyniki({ wszyscy, formularze, tabela: MNOZNIKI_DOMYSLNE, skala: "srednie", finalowy: false, polowa: false });
      const kgWynik = wyniki.find((w) => w.czlonekId === "kg");
      expect(kgWynik?.srednia).toBe(7.33);
      expect(kgWynik?.wynik).toBe(11.73); // 7.33 * 1.6 = 11.728 -> 11.73
    });
  });
});
