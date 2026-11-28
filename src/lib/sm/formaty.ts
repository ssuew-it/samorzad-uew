// Daty systemu motywacyjnego w tekstach stron (Europe/Warsaw, pl/en).
// Czysta logika, bez I/O.
import { oknoDla } from "./kalendarz";
import type { Miesiac } from "./zasady";

type Jezyk = "pl" | "en";

const STREFA = "Europe/Warsaw";

/** Termin z godziną: „5 stycznia 2027, 23:59” / „January 5, 2027, 23:59”. */
export function terminTekst(d: Date, jezyk: Jezyk): string {
  const data = new Intl.DateTimeFormat(jezyk, { day: "numeric", month: "long", year: "numeric", timeZone: STREFA }).format(d);
  const godzina = new Intl.DateTimeFormat(jezyk, { hour: "2-digit", minute: "2-digit", hourCycle: "h23", timeZone: STREFA }).format(d);
  return `${data}, ${godzina}`;
}

/** Sam dzień i miesiąc: „1 lutego” (dopełniacz z Intl) / „February 1”. */
export function dzienMiesiacTekst(d: Date, jezyk: Jezyk): string {
  return new Intl.DateTimeFormat(jezyk, { day: "numeric", month: "long", timeZone: STREFA }).format(d);
}

/** Miesiąc następny po `m` („2026-12” -> „2027-01”). */
export function miesiacPo(m: Miesiac): Miesiac {
  const [rok, miesiac] = m.split("-").map(Number);
  return miesiac === 12 ? `${rok + 1}-01` : `${rok}-${String(miesiac + 1).padStart(2, "0")}`;
}

/**
 * Otwarcie następnego okna ocen, gdy bieżące (za miesiąc `oceniany`) jest już
 * zamknięte: okno za miesiąc kalendarzowy, w którym właśnie jesteśmy, czyli
 * 1. dnia kolejnego miesiąca.
 */
export function nastepneOtwarcie(oceniany: Miesiac): Date {
  return oknoDla(miesiacPo(oceniany)).otwarcie;
}

/** Wynik i średnia: zawsze 2 miejsca po przecinku („21,76” / „21.76”). */
export function liczba2(n: number, jezyk: Jezyk): string {
  return new Intl.NumberFormat(jezyk === "pl" ? "pl-PL" : "en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(n);
}

/** Mnożnik jak w arkuszu: co najmniej jedno miejsce po przecinku („3,0”, „3,2”, „2,25”). */
export function liczbaMnoznika(n: number, jezyk: Jezyk): string {
  return new Intl.NumberFormat(jezyk === "pl" ? "pl-PL" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 2, useGrouping: false }).format(n);
}

/** Punkty i inne liczby: bez zbędnych zer („3,2”, „2,25”, „2”), bez grupowania tysięcy. */
export function liczbaKrotka(n: number, jezyk: Jezyk): string {
  return new Intl.NumberFormat(jezyk === "pl" ? "pl-PL" : "en-GB", { maximumFractionDigits: 2, useGrouping: false }).format(n);
}
