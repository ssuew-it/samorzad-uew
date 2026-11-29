// Pomocnik tylko dla testów: baza PGlite w pamięci (bez pliku na dysku),
// od razu po migracji. Bez „server-only” - testy odpalają to w Vitest/Node,
// nie przez Next.js.
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "./db";
import { migruj } from "./migracje";

/**
 * `Db` rozszerzone o `close()` - testy, które tworzą bazę raz na plik
 * (`beforeAll`), powinny ją też raz zamknąć (`afterAll`), żeby nie trzymać
 * otwartych instancji PGlite (każda to osobny proces wasm) przez cały bieg
 * `vitest run`. Strukturalnie to wciąż `Db` - istniejący kod przyjmujący
 * samo `Db` działa bez zmian.
 */
export interface BazaTestowa extends Db {
  close(): Promise<void>;
}

export async function nowaBazaTestowa(): Promise<BazaTestowa> {
  const pglite = new PGlite();

  const db: BazaTestowa = {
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
    async close() {
      await pglite.close();
    },
  };

  await migruj(db);
  return db;
}
