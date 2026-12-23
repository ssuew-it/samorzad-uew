/**
 * Terminy dyplomowania na podstronie Infopacku.
 *
 * Daty są zwykłymi wierszami zakładki „Terminy” - strona znajduje je po
 * kolumnie „id”. Wiersz z arkusza wygrywa z kopią w kodzie, a czego w arkuszu
 * brakuje, to bierzemy z `TERMINY_Z_KODU`. Na nowy rok wystarczy zmienić daty
 * w tych samych wierszach (docs/JAK-EDYTOWAC.md).
 */
import { TERMINY_Z_KODU, type Termin } from "./terminy";

/** Wariant studenta → id wiersza z terminem podstawowym i ostatecznym. */
export const WARIANTY = {
  firstWinter: { primary: "dyplom-1-zima", final: "dyplom-koniec-zima" },
  secondWinter: { primary: "dyplom-2-zima", final: "dyplom-koniec-zima" },
  firstSummer: { primary: "dyplom-1-lato", final: "dyplom-koniec-lato" },
  secondSummer: { primary: "dyplom-2-lato", final: "dyplom-koniec-lato" },
  taxSummer: { primary: "dyplom-rip-lato", final: "dyplom-koniec-lato" },
} as const;

export type Wariant = keyof typeof WARIANTY;
export const WARIANTY_KEYS = Object.keys(WARIANTY) as Wariant[];

const BEZ_OBRON = "dyplom-bez-obron-";

export interface TerminyDyplomowania {
  warianty: Record<Wariant, { primary: Termin; final: Termin }>;
  /** Okresy bez egzaminów dyplomowych, od najwcześniejszego. */
  bezObron: Termin[];
}

export function terminyDyplomowania(arkusz: Termin[]): TerminyDyplomowania {
  const znajdz = (id: string) => (arkusz.find((t) => t.id === id) ?? TERMINY_Z_KODU.find((t) => t.id === id))!;
  const okresy = (lista: Termin[]) => lista.filter((t) => t.id.startsWith(BEZ_OBRON));
  const zArkusza = okresy(arkusz);
  return {
    warianty: Object.fromEntries(
      WARIANTY_KEYS.map((k) => [k, { primary: znajdz(WARIANTY[k].primary), final: znajdz(WARIANTY[k].final) }]),
    ) as TerminyDyplomowania["warianty"],
    bezObron: (zArkusza.length ? zArkusza : okresy(TERMINY_Z_KODU)).toSorted((a, b) => a.start.localeCompare(b.start)),
  };
}

/** Pierwszy wariant, którego termin podstawowy jeszcze nie minął. */
export function najblizszyWariant(t: TerminyDyplomowania, dzis: string): Wariant {
  const przyszle = WARIANTY_KEYS.filter((k) => t.warianty[k].primary.start >= dzis);
  return przyszle.sort((a, b) => t.warianty[a].primary.start.localeCompare(t.warianty[b].primary.start))[0] ?? "firstWinter";
}
