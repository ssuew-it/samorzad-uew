// Który miesiąc pokazać na stronach panelu i wyników (`?m=YYYY-MM`).
// Czysta logika, bez I/O - miesiące projektu, policzone miesiące i bieżące
// okno dostaje z zewnątrz.
import type { Miesiac } from "./zasady";

const MIESIAC_RE = /^\d{4}-(0[1-9]|1[0-2])$/;

/**
 * Miesiąc z parametru adresu - tylko poprawny „YYYY-MM” i tylko jeden z
 * miesięcy projektu; inaczej null (wtedy strona bierze domyślny).
 */
export function miesiacZParametru(parametr: string | string[] | undefined, miesiace: readonly Miesiac[]): Miesiac | null {
  if (typeof parametr !== "string" || !MIESIAC_RE.test(parametr)) return null;
  return miesiace.includes(parametr) ? parametr : null;
}

/**
 * Domyślny miesiąc panelu projektowca: miesiąc bieżącego (albo ostatniego)
 * okna ocen, jeśli projekt wtedy trwa; inaczej ostatni miesiąc projektu.
 * Null tylko dla projektu bez miesięcy.
 */
export function domyslnyMiesiacPanelu(miesiace: readonly Miesiac[], biezacy: Miesiac): Miesiac | null {
  if (miesiace.includes(biezacy)) return biezacy;
  return miesiace.at(-1) ?? null;
}

/**
 * Domyślny miesiąc widoku KG: najnowszy policzony miesiąc projektu, nie
 * późniejszy niż miesiąc bieżącego okna; bez takiego - jak w panelu.
 */
export function domyslnyMiesiacKg(
  miesiace: readonly Miesiac[],
  policzone: readonly Miesiac[],
  biezacy: Miesiac,
): Miesiac | null {
  const kandydaci = policzone.filter((m) => miesiace.includes(m) && m <= biezacy).sort();
  return kandydaci.at(-1) ?? domyslnyMiesiacPanelu(miesiace, biezacy);
}
