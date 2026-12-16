// Walidacja wejścia akcji systemu motywacyjnego, zanim trafi do repozytorium.
// `zapiszFormularz` (repo-oceny.ts) sprawdza SENS zgłoszenia (czy lista ocen
// zgadza się z tym, kogo dana osoba naprawdę ocenia, czy oceny są w zakresie
// itd.) - ale zakłada, że dostaje dane o właściwym KSZTAŁCIE (`ZgloszenieOcen`).
// Akcja serwera dostaje `unknown` z formularza/żądania klienta, więc musi
// najpierw sprawdzić kształt i typy - to robi ten plik. Bez zoda (brak nowej
// zależności - patrz ustalenia Tasku 6): ręczny, ale prosty parser.
import type { ZgloszenieOcen } from "./repo-oceny";

// Limit długości list - whoever wysyła zgłoszenie nie powinien móc wysłać
// tysięcy wierszy (DoS na parsowanie/zapis); żaden realny projekt nie ma
// więcej niż kilkudziesięciu osób czy pytań.
const LIMIT_LISTY = 200;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Czy `v` jest tekstem w formacie UUID - używane też przez akcje serwera
 *  (sm.ts) do sprawdzenia identyfikatorów (`projektId`...) przed zapytaniem
 *  do bazy, zamiast puszczać surowy tekst do kolumny `uuid` (Postgres rzuca
 *  wyjątek na niepoprawny format, co i tak skończy się statusem "error" -
 *  ale lepiej odrzucić to jako zły kształt wejścia, zanim dojdzie do bazy). */
export function jestUuid(v: unknown): v is string {
  return typeof v === "string" && UUID_RE.test(v);
}

function jestUuidAlboNull(v: unknown): v is string | null {
  return v === null || jestUuid(v);
}

function jestTablica(v: unknown): v is unknown[] {
  return Array.isArray(v) && v.length <= LIMIT_LISTY;
}

function parsujOcene(w: unknown): ZgloszenieOcen["oceny"][number] | null {
  if (!w || typeof w !== "object") return null;
  const o = w as Record<string, unknown>;
  if (!jestUuid(o.ocenianyId)) return null;
  if (typeof o.ocena !== "number" || !Number.isFinite(o.ocena)) return null;
  if (typeof o.uzasadnienie !== "string") return null;
  return { ocenianyId: o.ocenianyId, ocena: o.ocena, uzasadnienie: o.uzasadnienie };
}

function parsujOdpowiedz(w: unknown): ZgloszenieOcen["odpowiedzi"][number] | null {
  if (!w || typeof w !== "object") return null;
  const o = w as Record<string, unknown>;
  if (!jestUuid(o.pytanieId)) return null;
  if (!jestUuidAlboNull(o.ocenianyId)) return null;
  if (typeof o.odpowiedz !== "string") return null;
  return { pytanieId: o.pytanieId, ocenianyId: o.ocenianyId, odpowiedz: o.odpowiedz };
}

/**
 * Sprawdza kształt i typy nieznanego wejścia i zwraca `ZgloszenieOcen` albo
 * `null` przy czymkolwiek niezgodnym - zła struktura, zły typ pola, zły
 * format UUID, za długa lista. Semantykę (czy to ten, kogo naprawdę
 * ocenia, czy ocena w zakresie 0-10...) sprawdza dalej `zapiszFormularz`.
 */
export function parsujZgloszenie(input: unknown): ZgloszenieOcen | null {
  if (!input || typeof input !== "object") return null;
  const z = input as Record<string, unknown>;

  if (!jestTablica(z.oceny)) return null;
  const oceny: ZgloszenieOcen["oceny"] = [];
  for (const w of z.oceny) {
    const o = parsujOcene(w);
    if (!o) return null;
    oceny.push(o);
  }

  if (!jestUuidAlboNull(z.wyroznienieId)) return null;
  if (typeof z.komentarz !== "string") return null;

  if (!jestTablica(z.odpowiedzi)) return null;
  const odpowiedzi: ZgloszenieOcen["odpowiedzi"] = [];
  for (const w of z.odpowiedzi) {
    const odp = parsujOdpowiedz(w);
    if (!odp) return null;
    odpowiedzi.push(odp);
  }

  // Pole doszło 15.12.2026 - stary klient (otwarta karta sprzed wdrożenia) go nie wyśle.
  if (z.wyroznienieUzasadnienie !== undefined && typeof z.wyroznienieUzasadnienie !== "string") return null;
  const wyroznienieUzasadnienie = typeof z.wyroznienieUzasadnienie === "string" ? z.wyroznienieUzasadnienie : "";

  return { oceny, wyroznienieId: z.wyroznienieId, wyroznienieUzasadnienie, komentarz: z.komentarz, odpowiedzi };
}
