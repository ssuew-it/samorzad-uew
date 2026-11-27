// Pomocnik tylko dla testów: baza PGlite w pamięci (bez pliku na dysku),
// od razu po migracji. Bez „server-only” - testy odpalają to w Vitest/Node,
// nie przez Next.js.
import { PGlite } from "@electric-sql/pglite";
import type { Db } from "./db";
import { migruj } from "./migracje";

export async function nowaBazaTestowa(): Promise<Db> {
  const pglite = new PGlite();

  const db: Db = {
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

  await migruj(db);
  return db;
}
