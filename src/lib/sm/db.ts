// Klient bazy systemu motywacyjnego. Serwerowy wyłącznie - oceny i wyniki nie mogą
// trafić do kodu przeglądarki (patrz „Anty-cele” w specyfikacji).
//
// getDb() wybiera adapter po zmiennych środowiskowych:
// - DATABASE_URL ustawiona -> Neon Postgres (produkcja, Vercel Marketplace);
// - inaczej SM_PGLITE_DIR ustawiona -> PGlite zapisany w tym katalogu (dev lokalnie,
//   bez usługi w tle); migrowany automatycznie przy pierwszym użyciu;
// - inaczej null - panel pokazuje „System ocen nie jest jeszcze włączony”.
//
// Paczka „@electric-sql/pglite” jest importowana dynamicznie wyłącznie w gałęzi
// PGlite, żeby build produkcyjny (bez DATABASE_URL, bez SM_PGLITE_DIR) nigdy jej
// nie ładował - stąd też next.config.ts ma ją w serverExternalPackages.
import "server-only";
import { dbZPoola, migruj } from "./migracje";

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: Pick<Db, "query">) => Promise<T>): Promise<T>;
}

// Jedna instancja (albo jej brak) na proces - leniwa, żeby `next build` bez
// DATABASE_URL nie próbował się łączyć z niczym. Trzymana na `globalThis`, nie
// w zmiennej modułu: Next potrafi załadować ten moduł osobno dla stron i dla
// tras API, a dwie instancje PGlite na jednym katalogu psują sobie nawzajem
// pliki bazy (dla Neona byłyby to tylko dwie pule połączeń, ale też zbędne).
const KLUCZ = Symbol.for("ssuew.sm.db");
const globalny = globalThis as typeof globalThis & { [KLUCZ]?: Promise<Db | null> };

export function getDb(): Promise<Db | null> {
  globalny[KLUCZ] ??= zbudujDb();
  return globalny[KLUCZ];
}

/** Tryb testów e2e: lokalna baza PGlite i jawnie włączony seed (playwright.config.ts). */
export function trybTestowSm(): boolean {
  return Boolean(process.env.SM_PGLITE_DIR) && process.env.SM_TEST_SEED === "1";
}

/**
 * Chwila bieżąca dla stron i akcji systemu motywacyjnego. Wszędzie
 * `await smNow()` zamiast `new Date()`, żeby testy e2e mogły ustawić zegar.
 *
 * Wyłącznie w trybie testów (`trybTestowSm()`) czyta ciasteczko `sm-now`
 * (data ISO) - na produkcji nie ma SM_PGLITE_DIR, więc ciasteczko ustawione
 * przez kogokolwiek niczego tam nie zmienia.
 */
export async function smNow(): Promise<Date> {
  if (!trybTestowSm()) return new Date();
  const { cookies } = await import("next/headers");
  const wartosc = (await cookies()).get("sm-now")?.value;
  const data = wartosc ? new Date(wartosc) : null;
  return data && !Number.isNaN(data.getTime()) ? data : new Date();
}

async function zbudujDb(): Promise<Db | null> {
  const { DATABASE_URL, SM_PGLITE_DIR } = process.env;

  if (DATABASE_URL) {
    const { Pool } = await import("@neondatabase/serverless");
    const pool = new Pool({ connectionString: DATABASE_URL });
    return dbZPoola(pool);
  }

  if (SM_PGLITE_DIR) {
    const { PGlite } = await import("@electric-sql/pglite");
    const pglite = new PGlite(SM_PGLITE_DIR);
    const db = dbZPglite(pglite);
    await migruj(db);
    return db;
  }

  return null;
}

/** Adapter PGlite - ma wbudowaną obsługę transakcji (`pglite.transaction`). */
function dbZPglite(pglite: InstanceType<typeof import("@electric-sql/pglite").PGlite>): Db {
  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const wynik = await pglite.query<T>(sql, params);
      return wynik.rows;
    },
    async transaction<T>(fn: (tx: Pick<Db, "query">) => Promise<T>): Promise<T> {
      return pglite.transaction(async (tx) => {
        const txDb: Pick<Db, "query"> = {
          query: async <U>(sql: string, params: unknown[] = []) => {
            const wynik = await tx.query<U>(sql, params);
            return wynik.rows;
          },
        };
        return fn(txDb);
      });
    },
  };
}
