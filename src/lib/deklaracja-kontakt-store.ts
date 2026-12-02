/**
 * Kontakt z Deklaracji dostępności w magazynie Global Config (ten sam, co
 * role Strefy), pod kluczem `deklaracja-kontakt`. Zapis: akcja
 * app/actions/deklaracja.ts (tylko superadmin).
 *
 * Strona Deklaracji czyta przez cache z tagiem: zapis odświeża go od razu
 * (updateTag), a strona nie pyta magazynu przy każdym wejściu.
 */
import "server-only";
import { unstable_cache } from "next/cache";
import { createClient } from "@vercel/global-config";
import { KONTAKT_DOMYSLNY, sprawdzKontakt, type KontaktDostepnosci } from "./deklaracja-kontakt";
import { rolesConnectionString } from "./roles-store";

export const KONTAKT_KEY = "deklaracja-kontakt";
export const KONTAKT_TAG = "deklaracja-kontakt";

const pobierz = unstable_cache(
  async (): Promise<KontaktDostepnosci> => {
    // Spójny odczyt: zaraz po zapisie (updateTag) zwykły odczyt brzegowy
    // oddałby jeszcze starą wartość, a cache zapamiętałby ją na godzinę.
    // Do źródła idziemy rzadko - raz na godzinę albo po zmianie.
    const raw = await createClient(rolesConnectionString()!).get(KONTAKT_KEY, { consistentRead: true });
    // Pusty klucz to zwykły stan „jeszcze nikt nie zapisał” - wtedy domyślny.
    if (raw == null) return KONTAKT_DOMYSLNY;
    const read = sprawdzKontakt(raw);
    if (!read.ok) throw new Error(`zły zapis w magazynie (pole ${read.pole})`);
    return read.kontakt;
  },
  [KONTAKT_KEY],
  { revalidate: 3600, tags: [KONTAKT_TAG] },
);

/**
 * Kontakt do wyświetlenia. Każdy błąd (brak magazynu, zły zapis, awaria)
 * kończy się kontaktem domyślnym - deklaracja nigdy nie może zostać bez
 * osoby kontaktowej, bo tego wymaga ustawa.
 */
export async function getKontaktDostepnosci(): Promise<KontaktDostepnosci> {
  if (!rolesConnectionString()) return KONTAKT_DOMYSLNY;
  try {
    return await pobierz();
  } catch (err) {
    console.error("[deklaracja] Nie udało się odczytać kontaktu", { error: err instanceof Error ? err.message : String(err) });
    return KONTAKT_DOMYSLNY;
  }
}

/** Kontakt prosto ze źródła, z pominięciem cache - dla formularza w Strefie. */
export async function getKontaktDoEdycji(): Promise<KontaktDostepnosci> {
  if (!rolesConnectionString()) return KONTAKT_DOMYSLNY;
  try {
    const raw = await createClient(rolesConnectionString()!).get(KONTAKT_KEY, { consistentRead: true });
    const read = raw == null ? null : sprawdzKontakt(raw);
    return read?.ok ? read.kontakt : KONTAKT_DOMYSLNY;
  } catch {
    return KONTAKT_DOMYSLNY;
  }
}
