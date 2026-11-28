// Wybór bazy systemu motywacyjnego i trybu testów e2e na podstawie zmiennych
// środowiskowych. Czysta funkcja (bez „server-only”), żeby dało się ją
// przetestować w Vitest - używa jej src/lib/sm/db.ts.
//
// Zasada nadrzędna: tryb testów (seed czyszczący tabele, zegar z ciasteczka)
// NIGDY nie może dotknąć bazy produkcyjnej. `vercel env pull .env.local`
// wpisuje DATABASE_URL produkcji, a `next start` uruchamiany przez Playwrighta
// czyta .env.local - stąd: tryb testów wymaga braku DATABASE_URL, a zmienne
// testowe razem z DATABASE_URL to głośna odmowa, nie cicha wygrana Neona.

type Env = Partial<Record<string, string | undefined>>;

export type WyborBazy =
  | { rodzaj: "neon" }
  | { rodzaj: "pglite"; test: boolean }
  | { rodzaj: "brak" }
  | { rodzaj: "odmowa"; powod: string };

export const POWOD_ODMOWY = "Tryb testowy z DATABASE_URL - odmowa, żeby nie skasować produkcyjnej bazy";

/** Tryb testów e2e: lokalny PGlite, jawnie włączony seed i ŻADNEJ bazy zdalnej. */
export function trybTestowSmDla(env: Env): boolean {
  return Boolean(env.SM_PGLITE_DIR) && env.SM_TEST_SEED === "1" && !env.DATABASE_URL;
}

/** Który adapter zbudować - o PGlite w trybie testów decyduje tryb, nie kolejność sprawdzeń. */
export function wybierzBaze(env: Env): WyborBazy {
  if (env.SM_TEST_SEED === "1" && env.DATABASE_URL) return { rodzaj: "odmowa", powod: POWOD_ODMOWY };
  if (trybTestowSmDla(env)) return { rodzaj: "pglite", test: true };
  if (env.DATABASE_URL) return { rodzaj: "neon" };
  if (env.SM_PGLITE_DIR) return { rodzaj: "pglite", test: false };
  return { rodzaj: "brak" };
}
