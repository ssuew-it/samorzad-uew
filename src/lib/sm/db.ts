// Klient bazy systemu motywacyjnego. Serwerowy wyłącznie - oceny i wyniki nie mogą
// trafić do kodu przeglądarki (patrz „Anty-cele” w specyfikacji).
//
// getDb() wybiera adapter po zmiennych środowiskowych (decyzja: wybierzBaze()
// w ./wybor-bazy.ts, tam też testy):
// - tryb testów e2e (SM_PGLITE_DIR + SM_TEST_SEED=1, BEZ DATABASE_URL) -> PGlite;
// - SM_TEST_SEED=1 razem z DATABASE_URL -> wyjątek (odmowa - seed czyściłby produkcję);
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
import { trybTestowSmDla, wybierzBaze } from "./wybor-bazy";

export interface Db {
  query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>;
  transaction<T>(fn: (tx: Pick<Db, "query">) => Promise<T>): Promise<T>;
  /** Znacznik adaptera z getDb() - seed testowy czyści tabele tylko na "pglite". */
  readonly rodzaj?: "neon" | "pglite";
}

// Jedna instancja (albo jej brak) na proces - leniwa, żeby `next build` bez
// DATABASE_URL nie próbował się łączyć z niczym. Trzymana na `globalThis`, nie
// w zmiennej modułu: Next potrafi załadować ten moduł osobno dla stron i dla
// tras API, a dwie instancje PGlite na jednym katalogu psują sobie nawzajem
// pliki bazy (dla Neona byłyby to tylko dwie pule połączeń, ale też zbędne).
const KLUCZ = Symbol.for("ssuew.sm.db");
const globalny = globalThis as typeof globalThis & { [KLUCZ]?: Promise<Db | null> };

export function getDb(): Promise<Db | null> {
  // Nieudane połączenie albo migracja nie może zostać w pamięci na zawsze -
  // kolejne żądanie spróbuje od nowa.
  globalny[KLUCZ] ??= zbudujDb().catch((blad: unknown) => {
    delete globalny[KLUCZ];
    throw blad;
  });
  return globalny[KLUCZ];
}

/** Tryb testów e2e: lokalny PGlite, jawnie włączony seed i brak DATABASE_URL (playwright.config.ts). */
export function trybTestowSm(): boolean {
  return trybTestowSmDla(process.env);
}

/** Czy wolno tu robić rzeczy wyłącznie testowe (czyszczenie tabel): tryb testów I baza to PGlite. */
export function czyBazaTestowa(db: Db): boolean {
  return trybTestowSm() && db.rodzaj === "pglite";
}

/**
 * Chwila bieżąca dla stron i akcji systemu motywacyjnego. Wszędzie
 * `await smNow()` zamiast `new Date()`, żeby testy e2e mogły ustawić zegar.
 *
 * Wyłącznie w trybie testów (`trybTestowSm()`) czyta ciasteczko `sm-now`
 * (data ISO). Tryb testów wymaga braku DATABASE_URL, więc przy bazie
 * produkcyjnej ciasteczko ustawione przez kogokolwiek niczego nie zmienia.
 */
export async function smNow(): Promise<Date> {
  if (!trybTestowSm()) return new Date();
  const { cookies } = await import("next/headers");
  const wartosc = (await cookies()).get("sm-now")?.value;
  const data = wartosc ? new Date(wartosc) : null;
  return data && !Number.isNaN(data.getTime()) ? data : new Date();
}

async function zbudujDb(): Promise<Db | null> {
  const wybor = wybierzBaze(process.env);

  // Głośno, nie po cichu: zmienne testowe obok bazy zdalnej to błąd konfiguracji
  // (np. .env.local z `vercel env pull` przy testach e2e).
  if (wybor.rodzaj === "odmowa") throw new Error(wybor.powod);

  if (wybor.rodzaj === "neon") {
    const { Pool } = await import("@neondatabase/serverless");
    const pool = new Pool({ connectionString: process.env.DATABASE_URL });
    const db = Object.assign(dbZPoola(pool), { rodzaj: "neon" as const });
    // Tabele zakłada sama strona przy pierwszym połączeniu instancji (zmienne
    // z Neona są w Vercelu „sensitive”, więc nie da się ich pobrać na komputer
    // i odpalić `npm run sm:migrate`). Migracje są idempotentne i pod blokadą.
    await migruj(db);
    return db;
  }

  if (wybor.rodzaj === "pglite") {
    const { PGlite } = await import("@electric-sql/pglite");
    const pglite = new PGlite(process.env.SM_PGLITE_DIR);
    const db = dbZPglite(pglite);
    await migruj(db);
    return db;
  }

  return null;
}

/** Adapter PGlite - ma wbudowaną obsługę transakcji (`pglite.transaction`). */
function dbZPglite(pglite: InstanceType<typeof import("@electric-sql/pglite").PGlite>): Db {
  return {
    rodzaj: "pglite",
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
