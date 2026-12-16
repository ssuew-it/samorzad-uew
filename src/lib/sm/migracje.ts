// Lista migracji i uruchamiacz - BEZ „server-only”, bo ten moduł musi dać się
// zaimportować z `scripts/sm-migrate.mjs` (plain Node, poza Next.js). Typ `Db`
// bierzemy z „./db” wyłącznie jako `import type` - znika w kompilacji, więc nie
// ściąga za sobą importu paczki „server-only”, której poza Next.js nie ma w
// node_modules (Next podstawia ją własnym aliasem bundlera).
//
// Adapter `dbZPoola` (Neon `Pool`) też mieszka tutaj, a nie w „db.ts” - z tego
// samego powodu: potrzebuje go i `db.ts` (produkcja), i skrypt migracyjny
// (poza Next.js), a sam `@neondatabase/serverless` nie wymaga „server-only”.
import type { Db } from "./db";
// Rozszerzenie ".ts" jest tu potrzebne: ten moduł importuje też
// `scripts/sm-migrate.mjs` przez plain Node (bez bundlera Next) - a Node, w
// odróżnieniu od resolvera „bundler” w TypeScripcie, nie dogadza rozszerzeń
// specyfikatorom względnym.
import { MNOZNIKI_DOMYSLNE } from "./zasady.ts";

export interface Migracja {
  id: string;
  sql: string;
}

// Format miesiąca używany we wszystkich tabelach: "YYYY-MM".
const MIESIAC_CHECK = "~ '^[0-9]{4}-(0[1-9]|1[0-2])$'";

// Wartości mnożników wstawiane literałami z MNOZNIKI_DOMYSLNE (src/lib/sm/zasady.ts) -
// jedno źródło prawdy, liczby nie są tu przepisywane ręcznie. Bezpieczne jako
// literały SQL: pochodzą z własnej stałej w kodzie, nie z danych użytkownika.
const SEED_MNOZNIKI = MNOZNIKI_DOMYSLNE.map(
  (m) => `('${m.skala}', '${m.grupa}', ${m.zwykly}, ${m.finalowy === null ? "null" : m.finalowy})`,
).join(",\n    ");

export const MIGRACJE: Migracja[] = [
  {
    id: "001_init",
    sql: `
    -- Projekty roku akademickiego (panel projektowca).
    create table sm_projekty (
      id uuid primary key default gen_random_uuid(),
      nazwa text not null,
      skala text not null check (skala in ('male', 'srednie', 'wieksze', 'duze')),
      miesiac_startu text not null check (miesiac_startu ${MIESIAC_CHECK}),
      start_w_polowie boolean not null default false,
      miesiac_finalowy text not null check (miesiac_finalowy ${MIESIAC_CHECK}),
      utworzono_przez text not null,
      utworzono_o timestamptz not null default now(),
      zaktualizowano_o timestamptz not null default now()
    );

    -- Osoby w projekcie, w okresach (zmiana funkcji = nowy okres od miesiąca X).
    create table sm_czlonkowie (
      id uuid primary key default gen_random_uuid(),
      projekt_id uuid not null references sm_projekty(id) on delete cascade,
      email text not null,
      imie_nazwisko text not null,
      funkcja text not null check (funkcja in ('kg', 'wice', 'cz', 'team', 'zewnetrzny')),
      pion text,
      od_miesiaca text not null check (od_miesiaca ${MIESIAC_CHECK}),
      do_miesiaca text check (do_miesiaca ${MIESIAC_CHECK})
    );

    -- Pytania projektowca: do konkretnej osoby (czlonek_id) albo na koniec (null).
    create table sm_pytania (
      id uuid primary key default gen_random_uuid(),
      projekt_id uuid not null references sm_projekty(id) on delete cascade,
      czlonek_id uuid references sm_czlonkowie(id) on delete cascade,
      typ text not null check (typ in ('tekst', 'skala')),
      tresc text not null
    );

    -- Jeden formularz na oceniającego, miesiąc i projekt.
    create table sm_formularze (
      id uuid primary key default gen_random_uuid(),
      projekt_id uuid not null references sm_projekty(id) on delete cascade,
      miesiac text not null check (miesiac ${MIESIAC_CHECK}),
      oceniajacy_id uuid not null references sm_czlonkowie(id) on delete cascade,
      wyroznienie_id uuid references sm_czlonkowie(id),
      komentarz text,
      wyslano_o timestamptz,
      unique (projekt_id, miesiac, oceniajacy_id)
    );

    -- Oceny 0-10 w formularzu, jedna na ocenianego.
    create table sm_oceny (
      formularz_id uuid not null references sm_formularze(id) on delete cascade,
      oceniany_id uuid not null references sm_czlonkowie(id) on delete cascade,
      ocena int not null check (ocena >= 0 and ocena <= 10),
      uzasadnienie text,
      primary key (formularz_id, oceniany_id)
    );

    -- Odpowiedzi sondażowe - kopia treści pytania (treść mogła się zmienić od tego czasu).
    create table sm_odpowiedzi (
      id uuid primary key default gen_random_uuid(),
      formularz_id uuid not null references sm_formularze(id) on delete cascade,
      pytanie_id uuid not null references sm_pytania(id) on delete cascade,
      tresc_pytania text not null,
      odpowiedz text
    );

    -- Zamrożone wyniki miesiąca (liczone w cronie, czytane przez panel).
    -- Kolumny liczbowe: numeric, nie double precision - wyniki to punkty
    -- zaokrąglane do 2 miejsc (policzWyniki w zasady.ts), a numeric
    -- nie ma niespodzianek zmiennoprzecinkowych przy takim zaokrąglaniu.
    create table sm_wyniki (
      projekt_id uuid not null references sm_projekty(id) on delete cascade,
      miesiac text not null check (miesiac ${MIESIAC_CHECK}),
      czlonek_id uuid not null references sm_czlonkowie(id) on delete cascade,
      srednia numeric,
      punkty_dodatkowe numeric not null default 0,
      mnoznik numeric,
      polowa boolean not null default false,
      wynik numeric,
      ukarany boolean not null default false,
      liczba_ocen int not null default 0,
      policzono timestamptz not null default now(),
      primary key (projekt_id, miesiac, czlonek_id)
    );

    -- Historia przeliczeń miesiąca po zamknięciu okna (kto, kiedy).
    create table sm_przeliczenia (
      id uuid primary key default gen_random_uuid(),
      projekt_id uuid not null references sm_projekty(id) on delete cascade,
      miesiac text not null check (miesiac ${MIESIAC_CHECK}),
      kto text not null,
      kiedy timestamptz not null default now()
    );

    -- Tabela mnożników - dane w panelu (edytowalne przez superadmina), nie stała w kodzie.
    -- Seed = MNOZNIKI_DOMYSLNE z zasady.ts (jedno źródło prawdy dla tych liczb).
    create table sm_mnozniki (
      skala text not null check (skala in ('male', 'srednie', 'wieksze', 'duze')),
      grupa text not null check (grupa in ('kg', 'zarzad', 'team')),
      zwykly numeric not null,
      finalowy numeric,
      primary key (skala, grupa)
    );

    insert into sm_mnozniki (skala, grupa, zwykly, finalowy) values
    ${SEED_MNOZNIKI};

    -- Log wysłanych maili (otwarcie / przypomnienie / wyniki) - żeby cron nie wysłał dwa razy.
    create table sm_wysylki (
      id uuid primary key default gen_random_uuid(),
      projekt_id uuid not null references sm_projekty(id) on delete cascade,
      miesiac text not null check (miesiac ${MIESIAC_CHECK}),
      rodzaj text not null check (rodzaj in ('otwarcie', 'przypomnienie', 'wyniki')),
      wyslano_o timestamptz not null default now(),
      unique (projekt_id, miesiac, rodzaj)
    );
    `,
  },
  {
    // Dopisane w Task 4: pytania projektowca mają kolejność wyświetlania ustalaną
    // przez wywołującego (repo-projekty.ts: zapiszPytanie) - w migracji 001 tej
    // kolumny jeszcze nie było. Musi iść po "001_init", bo ta migracja dopiero
    // tworzy tabelę sm_pytania, którą tu zmieniamy.
    id: "002_pytania_kolejnosc",
    sql: `
    alter table sm_pytania add column kolejnosc integer not null default 0;
    `,
  },
  {
    // Trwałość historii odpowiedzi sondażowych (przegląd Task 4, runda 1):
    // usunięcie pytania (usunPytanie) nie może wymazać już oddanych odpowiedzi
    // na nie - a kaskada z 001_init na pytanie_id właśnie to robiła. Teraz
    // usunięcie pytania tylko odczepia odpowiedź od niego (pytanie_id -> null);
    // treść pytania i tak jest zachowana osobno w tresc_pytania (kopia z chwili
    // wysłania formularza). Dodajemy też oceniany_id - przy odpowiedziach do
    // konkretnej osoby to on (nie samo pytanie_id, które może zniknąć) mówi,
    // kogo odpowiedź dotyczyła, więc zmiana czlonekId pytania po fakcie nie
    // przepisuje historycznych odpowiedzi na inną osobę.
    id: "003_odpowiedzi_trwale",
    sql: `
    alter table sm_odpowiedzi alter column pytanie_id drop not null;
    alter table sm_odpowiedzi drop constraint sm_odpowiedzi_pytanie_id_fkey;
    alter table sm_odpowiedzi add constraint sm_odpowiedzi_pytanie_id_fkey
      foreign key (pytanie_id) references sm_pytania(id) on delete set null;
    alter table sm_odpowiedzi add column oceniany_id uuid references sm_czlonkowie(id) on delete set null;
    alter table sm_odpowiedzi add constraint sm_odpowiedzi_formularz_pytanie_unique unique (formularz_id, pytanie_id);
    `,
  },
  {
    // Rundy testowe (14.12.2026): ręcznie otwierane okno ocen projektu, żeby
    // przetestować cały obieg (maile, formularze, wyniki) przed prawdziwym
    // oknem 1-5. Jedna runda na projekt. Dane rundy leżą w zwykłych tabelach
    // pod jej miesiącem - usunięcie rundy (runda-testowa.ts) kasuje je razem
    // z nią, a cron czyści rundę przed prawdziwym oknem tego miesiąca.
    id: "004_rundy_testowe",
    sql: `
    create table sm_rundy_testowe (
      projekt_id uuid primary key references sm_projekty(id) on delete cascade,
      miesiac text not null check (miesiac ${MIESIAC_CHECK}),
      otwarta timestamptz not null default now(),
      zamknieta timestamptz,
      uruchomil text not null
    );
    `,
  },
  {
    // Uwagi osoby prowadzącej system (15.12.2026): wyróżnienie wymaga
    // uzasadnienia, a projektowiec widzi je przy wyróżnieniach osoby.
    id: "005_wyroznienie_uzasadnienie",
    sql: `
    alter table sm_formularze add column wyroznienie_uzasadnienie text;
    `,
  },
];

/**
 * Wykonuje migracje z MIGRACJE po kolei, każdą w swojej transakcji. Tabela
 * `sm_migracje` pamięta, co już zrobiono - drugie wywołanie nic nie zmienia.
 */
export async function migruj(db: Db): Promise<void> {
  // Wszystko w jednej transakcji pod blokadą doradczą: na Vercelu kilka
  // instancji może wystartować naraz i każda woła migruj() - druga czeka na
  // pierwszą, a potem widzi już zapisane migracje i nic nie robi. Bez blokady
  // równoległe `create table` potrafią się wywrócić na duplikacie.
  await db.transaction(async (tx) => {
    await tx.query("select pg_advisory_xact_lock(724301)");
    await tx.query("create table if not exists sm_migracje (id text primary key, wykonano timestamptz not null default now())");

    const wykonane = await tx.query<{ id: string }>("select id from sm_migracje");
    const zrobione = new Set(wykonane.map((w) => w.id));

    for (const migracja of MIGRACJE) {
      if (zrobione.has(migracja.id)) continue;
      for (const polecenie of podzielNaPolecenia(migracja.sql)) {
        await tx.query(polecenie);
      }
      await tx.query("insert into sm_migracje (id) values ($1)", [migracja.id]);
    }
  });
}

// `Db.query` jest myślane jako jedno polecenie (tak zachowuje się PGlite -
// wiele poleceń naraz ma dopiero `exec`), więc migracje z wielu `create table`
// dzielimy same, po średnikach - w tym schemacie nie występują w literałach.
//
// UWAGA przy pisaniu kolejnych migracji: ten podział jest naiwny (goły
// `split(";")`) - nie rozumie średników wewnątrz łańcuchów tekstowych,
// komentarzy SQL, bloków `DO $$ ... $$` ani ciał funkcji (`create function`).
// Taka migracja wymagałaby innego mechanizmu (albo pisania jej jako jedno
// polecenie, albo rozbudowania tego parsera).
function podzielNaPolecenia(sql: string): string[] {
  return sql
    .split(";")
    .map((polecenie) => polecenie.trim())
    .filter((polecenie) => polecenie.length > 0);
}

/** Adapter Neon `Pool` (@neondatabase/serverless) - BEGIN/COMMIT/ROLLBACK na jednym kliencie. */
export function dbZPoola(pool: InstanceType<typeof import("@neondatabase/serverless").Pool>): Db {
  return {
    async query<T>(sql: string, params: unknown[] = []): Promise<T[]> {
      const wynik = await pool.query(sql, params);
      return wynik.rows as T[];
    },
    async transaction<T>(fn: (tx: Pick<Db, "query">) => Promise<T>): Promise<T> {
      const klient = await pool.connect();
      try {
        await klient.query("BEGIN");
        const tx: Pick<Db, "query"> = {
          query: async <U>(sql: string, params: unknown[] = []) => {
            const wynik = await klient.query(sql, params);
            return wynik.rows as U[];
          },
        };
        const wynik = await fn(tx);
        await klient.query("COMMIT");
        return wynik;
      } catch (e) {
        await klient.query("ROLLBACK");
        throw e;
      } finally {
        klient.release();
      }
    },
  };
}
