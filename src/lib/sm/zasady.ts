// Zasady systemu motywacyjnego: kto kogo ocenia i liczenie wyników.
// Czysta logika, bez I/O - dane (okresy, formularze, mnożniki) dostaje z zewnątrz.

export type Funkcja = "kg" | "wice" | "cz" | "team" | "zewnetrzny";

/**
 * Funkcje, które widzą wyniki swojego projektu (bez własnego wiersza i bez
 * autorów ocen): Koordynator Generalny i Wicekoordynator (od 14.12.2026).
 */
export const FUNKCJE_Z_WYNIKAMI: readonly Funkcja[] = ["kg", "wice"];

/** Najkrótsze uzasadnienie oceny (znaki po obcięciu spacji) - obowiązkowe od 14.12.2026. */
export const MIN_UZASADNIENIA = 20;

export const widziWyniki = (funkcja: Funkcja): boolean => FUNKCJE_Z_WYNIKAMI.includes(funkcja);
export type Skala = "male" | "srednie" | "wieksze" | "duze";
export type Miesiac = string; // "YYYY-MM"

export interface CzlonekOkres {
  id: string;
  email: string;
  imieNazwisko: string;
  funkcja: Funkcja;
  pion: string | null;
  odMiesiaca: Miesiac;
  doMiesiaca: Miesiac | null;
}

export type Czlonek = Omit<CzlonekOkres, "odMiesiaca" | "doMiesiaca">;

export interface Mnoznik {
  skala: Skala;
  grupa: "kg" | "zarzad" | "team";
  zwykly: number;
  finalowy: number | null;
}

export interface FormularzOcen {
  oceniajacyId: string;
  oceny: Record<string, number>;
  wyroznienieId: string | null;
}

export interface Wynik {
  czlonekId: string;
  srednia: number | null;
  punktyDodatkowe: number;
  mnoznik: number | null;
  polowa: boolean;
  wynik: number | null;
  ukarany: boolean;
  liczbaOcen: number;
}

// Mnożniki z LEGENDY arkusza "SYSTEM MOTYWACYJNY PROJEKTOWY 26/27".
// Małe projekty nie mają wiersza "zarząd" - CZ/Wice KG dostają wtedy mnożnik Teamu (fallback w mnoznikDla).
export const MNOZNIKI_DOMYSLNE: Mnoznik[] = [
  { skala: "male", grupa: "kg", zwykly: 1.5, finalowy: 3.0 },
  { skala: "male", grupa: "team", zwykly: 1.0, finalowy: 2.0 },

  { skala: "srednie", grupa: "kg", zwykly: 1.6, finalowy: 3.2 },
  { skala: "srednie", grupa: "zarzad", zwykly: 1.5, finalowy: 3.0 },
  { skala: "srednie", grupa: "team", zwykly: 1.3, finalowy: 2.6 },

  { skala: "wieksze", grupa: "kg", zwykly: 2.25, finalowy: 4.5 },
  { skala: "wieksze", grupa: "zarzad", zwykly: 2.0, finalowy: 4.0 },
  { skala: "wieksze", grupa: "team", zwykly: 1.6, finalowy: 3.2 },

  { skala: "duze", grupa: "kg", zwykly: 3.0, finalowy: 6.0 },
  { skala: "duze", grupa: "zarzad", zwykly: 2.5, finalowy: 5.0 },
  { skala: "duze", grupa: "team", zwykly: 2.0, finalowy: 4.0 },
];

/** Ludzie aktywni w danym miesiącu (okresy mogą mieć kilka wpisów dla jednej osoby - np. awans). */
export function aktywniWMiesiacu(okresy: CzlonekOkres[], m: Miesiac): Czlonek[] {
  return okresy
    .filter((o) => o.odMiesiaca <= m && (o.doMiesiaca === null || m <= o.doMiesiaca))
    .map(({ odMiesiaca, doMiesiaca, ...czlonek }) => czlonek);
}

const PORZADEK_FUNKCJI: Record<Funkcja, number> = {
  kg: 0,
  wice: 1,
  cz: 2,
  team: 3,
  zewnetrzny: 4,
};

/** Porządek wyświetlania osób: KG, Wice, CZ, Team, zewnętrzny; w grupie alfabetycznie. */
export function porownajCzlonkow(a: Pick<Czlonek, "funkcja" | "imieNazwisko">, b: Pick<Czlonek, "funkcja" | "imieNazwisko">): number {
  const roznica = PORZADEK_FUNKCJI[a.funkcja] - PORZADEK_FUNKCJI[b.funkcja];
  if (roznica !== 0) return roznica;
  return a.imieNazwisko.localeCompare(b.imieNazwisko, "pl");
}

function sortujKogoOcenia(lista: Czlonek[]): Czlonek[] {
  return [...lista].sort(porownajCzlonkow);
}

/** Kogo dana osoba ma ocenić w danym miesiącu - wynik w porządku KG, Wice, CZ, Team, alfabetycznie w grupie. */
export function kogoOcenia(oceniajacy: Czlonek, wszyscy: Czlonek[]): Czlonek[] {
  const inni = wszyscy.filter((c) => c.id !== oceniajacy.id);
  let docelowi: Czlonek[];

  switch (oceniajacy.funkcja) {
    case "kg":
      // Cały zarząd projektu - Wice KG i CZ. Teamu i zewnętrznego nie ocenia.
      docelowi = inni.filter((c) => c.funkcja === "wice" || c.funkcja === "cz");
      break;
    case "wice":
      // Wszyscy poza sobą i zewnętrznym.
      docelowi = inni.filter((c) => c.funkcja !== "zewnetrzny");
      break;
    case "cz":
      // Cały zarząd (KG, Wice, pozostali CZ) i swój pion (swój Team).
      docelowi = inni.filter(
        (c) =>
          c.funkcja === "kg" ||
          c.funkcja === "wice" ||
          c.funkcja === "cz" ||
          (c.funkcja === "team" && c.pion === oceniajacy.pion),
      );
      break;
    case "team":
      // Swojego CZ, KG i Wice KG.
      docelowi = inni.filter(
        (c) => c.funkcja === "kg" || c.funkcja === "wice" || (c.funkcja === "cz" && c.pion === oceniajacy.pion),
      );
      break;
    case "zewnetrzny":
      // Tylko KG.
      docelowi = inni.filter((c) => c.funkcja === "kg");
      break;
    default:
      docelowi = [];
  }

  return sortujKogoOcenia(docelowi);
}

/** Grupa mnożnika dla funkcji: kg -> "kg", wice/cz -> "zarząd", team -> "team"; zewnętrzny nie ma mnożnika. */
function grupaMnoznika(funkcja: Funkcja): "kg" | "zarzad" | "team" | null {
  if (funkcja === "zewnetrzny") return null;
  if (funkcja === "kg") return "kg";
  if (funkcja === "team") return "team";
  return "zarzad"; // wice, cz
}

/** Mnożnik dla funkcji i skali projektu; brak wiersza zarządu dla danej skali -> fallback na wiersz Teamu. */
export function mnoznikDla(funkcja: Funkcja, skala: Skala, finalowy: boolean, tabela: Mnoznik[]): number | null {
  const grupa = grupaMnoznika(funkcja);
  if (grupa === null) return null;

  let wiersz = tabela.find((w) => w.skala === skala && w.grupa === grupa);
  if (!wiersz && grupa === "zarzad") {
    wiersz = tabela.find((w) => w.skala === skala && w.grupa === "team");
  }
  if (!wiersz) return null;

  return finalowy ? wiersz.finalowy : wiersz.zwykly;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Liczy wyniki wszystkich osób za jeden miesiąc, według macierzy kogoOcenia i formularzy ocen. */
export function policzWyniki(p: {
  wszyscy: Czlonek[];
  formularze: FormularzOcen[];
  tabela: Mnoznik[];
  skala: Skala;
  finalowy: boolean;
  polowa: boolean;
}): Wynik[] {
  const { wszyscy, formularze, tabela, skala, finalowy, polowa } = p;
  const formularzePoOceniajacym = new Map(formularze.map((f) => [f.oceniajacyId, f]));

  const otrzymaneOceny = new Map<string, number[]>();
  const wyroznienia = new Map<string, number>();
  const ukarani = new Set<string>();

  const dodajOcene = (czlonekId: string, ocena: number) => {
    const lista = otrzymaneOceny.get(czlonekId);
    if (lista) lista.push(ocena);
    else otrzymaneOceny.set(czlonekId, [ocena]);
  };

  for (const oceniajacy of wszyscy) {
    const docelowi = kogoOcenia(oceniajacy, wszyscy);
    if (docelowi.length === 0) continue;

    const formularz = formularzePoOceniajacym.get(oceniajacy.id);

    if (!formularz) {
      // Kara za brak ocen: każdy, kogo miał ocenić, dostaje od niego 5.
      ukarani.add(oceniajacy.id);
      for (const osoba of docelowi) {
        dodajOcene(osoba.id, 5);
      }
      continue;
    }

    for (const osoba of docelowi) {
      const ocena = formularz.oceny[osoba.id];
      if (typeof ocena === "number") {
        dodajOcene(osoba.id, ocena);
      }
    }

    if (formularz.wyroznienieId && docelowi.some((osoba) => osoba.id === formularz.wyroznienieId)) {
      const wyroznionyId = formularz.wyroznienieId;
      wyroznienia.set(wyroznionyId, (wyroznienia.get(wyroznionyId) ?? 0) + 1);
    }
  }

  return wszyscy.map((czlonek) => {
    const oceny = otrzymaneOceny.get(czlonek.id) ?? [];
    const liczbaOcen = oceny.length;
    const ukarany = ukarani.has(czlonek.id);

    let srednia: number | null;
    if (ukarany) {
      // Legenda: wynik (średnia) ukaranej osoby to 5, niezależnie od ocen, które sama dostała.
      srednia = 5;
    } else if (liczbaOcen === 0) {
      srednia = null;
    } else {
      srednia = round2(oceny.reduce((suma, o) => suma + o, 0) / liczbaOcen);
    }

    const punktyDodatkowe = ukarany ? 0 : 2 * (wyroznienia.get(czlonek.id) ?? 0);
    const mnoznik = mnoznikDla(czlonek.funkcja, skala, finalowy, tabela);

    const wynik =
      srednia === null || mnoznik === null
        ? null
        : round2((srednia + punktyDodatkowe) * mnoznik * (polowa ? 0.5 : 1));

    return {
      czlonekId: czlonek.id,
      srednia,
      punktyDodatkowe,
      mnoznik,
      polowa,
      wynik,
      ukarany,
      liczbaOcen,
    };
  });
}
