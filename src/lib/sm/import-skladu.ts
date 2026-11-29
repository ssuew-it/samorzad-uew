import type { CzlonekOkres, Funkcja, Miesiac } from "./zasady";

/**
 * Skład projektu wklejony z arkusza (Excel, Arkusze Google): jeden wiersz =
 * jedna osoba, kolumny w kolejności
 *   e-mail | imię i nazwisko | funkcja | pion | od | do
 * Kopiowanie komórek daje tabulatory; przyjmujemy też średnik i przecinek.
 * Pierwszy wiersz bez „@” w pierwszej kolumnie traktujemy jak nagłówek.
 * Czysta funkcja - zapis i sprawdzanie nakładających się okresów robi akcja.
 */
export interface WierszImportu {
  /** Numer wiersza we wklejonym tekście (od 1) - do komunikatów. */
  nr: number;
  dane?: Omit<CzlonekOkres, "id">;
  blad?: string;
}

const DOMENA = "@samorzad.ue.wroc.pl";

/** Nazwy funkcji, jakie ludzie wpisują w arkuszu (małe litery, bez polskich znaków). */
const FUNKCJE: Record<string, Funkcja> = {
  kg: "kg",
  koordynator: "kg",
  koordynatorka: "kg",
  "koordynator generalny": "kg",
  wice: "wice",
  "wice kg": "wice",
  wicekg: "wice",
  wicekoordynator: "wice",
  wicekoordynatorka: "wice",
  cz: "cz",
  zarzad: "cz",
  "czlonek zarzadu": "cz",
  "czlonkini zarzadu": "cz",
  "czlonek zarzadu pionu": "cz",
  team: "team",
  zespol: "team",
  "czlonek teamu": "team",
  "czlonkini teamu": "team",
  zewnetrzny: "zewnetrzny",
  zewnetrzna: "zewnetrzny",
  "oceniajacy z zewnatrz": "zewnetrzny",
};

const bezOgonkow = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ł/g, "l")
    .replace(/\s+/g, " ")
    .trim();

/** „2026-12”, „12.2026”, „12/2026”, „1.2027” → „2026-12”; null, gdy to nie miesiąc. */
function miesiac(v: string): Miesiac | null {
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})$/.exec(s);
  const [rok, mies] = m ? [m[1], m[2]] : ((m = /^(\d{1,2})[./](\d{4})$/.exec(s)) ? [m[2], m[1]] : [null, null]);
  if (!rok || !mies) return null;
  const n = Number(mies);
  if (n < 1 || n > 12) return null;
  return `${rok}-${String(n).padStart(2, "0")}`;
}

function separator(linia: string): string {
  if (linia.includes("\t")) return "\t";
  if (linia.includes(";")) return ";";
  return ",";
}

export function parsujSklad(tekst: string, domyslnyOd: Miesiac): WierszImportu[] {
  const wynik: WierszImportu[] = [];
  const linie = tekst.replace(/\r\n?/g, "\n").split("\n");

  let pierwsza = true;

  linie.forEach((linia, i) => {
    if (!linia.trim()) return;
    const czyPierwsza = pierwsza;
    pierwsza = false;
    const kolumny = linia.split(separator(linia)).map((k) => k.trim());
    const [emailBrut = "", imie = "", funkcjaBrut = "", pionBrut = "", odBrut = "", doBrut = ""] = kolumny;

    // Nagłówek („E-mail”, „Imię i nazwisko”…) - tylko jako pierwszy niepusty wiersz.
    if (czyPierwsza && !emailBrut.includes("@")) return;

    const nr = i + 1;
    const blad = (opis: string) => wynik.push({ nr, blad: opis });

    const email = emailBrut.toLowerCase();
    if (!/^[^\s@,;]+@[^\s@,;]+$/.test(email) || !email.endsWith(DOMENA)) return blad(`adres spoza domeny ${DOMENA}`);
    if (!imie || imie.length > 200) return blad("brak imienia i nazwiska");

    const funkcja = FUNKCJE[bezOgonkow(funkcjaBrut)];
    if (!funkcja) return blad(`nieznana funkcja „${funkcjaBrut}”`);

    const pion = pionBrut ? pionBrut.slice(0, 100) : null;
    if ((funkcja === "cz" || funkcja === "team") && !pion) return blad("brak pionu (potrzebny dla Członka Zarządu i Teamu)");

    const od = odBrut ? miesiac(odBrut) : domyslnyOd;
    if (!od) return blad(`zły miesiąc „${odBrut}”`);
    const doM = doBrut ? miesiac(doBrut) : null;
    if (doBrut && !doM) return blad(`zły miesiąc „${doBrut}”`);
    if (doM && doM < od) return blad("koniec okresu przed początkiem");

    wynik.push({ nr, dane: { email, imieNazwisko: imie, funkcja, pion, odMiesiaca: od, doMiesiaca: doM } });
  });

  return wynik;
}
