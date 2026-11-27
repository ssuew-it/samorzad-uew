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
// DATABASE_URL nie próbował się łączyć z niczym.
let instancja: Promise<Db | null> | null = null;

export function getDb(): Promise<Db | null> {
  if (!instancja) {
    instancja = zbudujDb();
  }
  return instancja;
}

/**
 * Chwila bieżąca dla akcji systemu motywacyjnego - na razie zwykłe `new Date()`.
 * Akcje wołają `await smNow()` (nie `new Date()` wprost), żeby Task 7 mógł tu
 * podmienić zegar w testach e2e bez zmiany miejsc wywołania.
 */
export async function smNow(): Promise<Date> {
  return new Date();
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
