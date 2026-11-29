# System motywacyjny (oceny miesięczne w projektach) - plan budowy

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Panel w Strefie Działacza, który co miesiąc zbiera oceny w projektach (formularz dopasowany do osoby), pilnuje okna 1-5, przypomina i sam liczy wyniki systemu motywacyjnego.

**Architecture:** Czysta logika (kto kogo ocenia, liczenie, kalendarz) w `src/lib/sm/` bez I/O, testowana jednostkowo. Dane w Neon Postgres przez cienki interfejs `Db` (produkcja: Neon, testy i e2e: PGlite w pamięci/katalogu). Strony w `/strefa-dzialacza/...` jako komponenty serwerowe z małymi wyspami formularzy; zapis przez akcje serwera sprawdzające sesję, rolę i członkostwo. Raz dziennie Vercel Cron wysyła maile (przez istniejący Apps Script) i liczy wyniki.

**Tech Stack:** Next.js 16 (App Router, akcje serwera), `@neondatabase/serverless` (Pool), `@electric-sql/pglite` (dev/test), next-intl, Vitest, Playwright + axe, Google Apps Script (maile).

**Spec:** `docs/superpowers/specs/2026-11-27-system-motywacyjny-design.md`

## Global Constraints

- Teksty strony: wyłącznie „-”, nigdy „—” ani „–”; „Działacz/e/y” wielką literą; pełna nazwa Uczelni; ton prosty, bez oczywistych instrukcji.
- Każdy tekst UI w `messages/pl.json` i `messages/en.json` (przestrzeń `sm`); nowe strony przez `withPageMessages(...)` + `npm run i18n:namespaces`.
- WCAG to wymóg twardy: etykiety pól, fokus, kontrast, axe bez naruszeń; minimalny rozmiar tekstu 12 px (0.75rem).
- Animacje tylko `m.*` z `motion/react`; w komponentach serwerowych ikony z `@phosphor-icons/react/ssr`.
- Kod bazy wyłącznie po stronie serwera: `import "server-only"` w każdym module `src/lib/sm/*` z dostępem do bazy; żadnych danych ocen w adresach poza UUID; strony panelu dynamiczne (sesja), nic osobistego w cache CDN.
- Skala oceny: liczba całkowita 0-10. Okno: od 1. dnia M+1 00:00 do 5. dnia 23:59:59.999, strefa `Europe/Warsaw`.
- Oceniani nie widzą swoich ocen ani wyników; KG widzi wyniki projektu bez własnego wiersza i bez tożsamości oceniających; projektowiec (`projekty`) i superadmin widzą wszystko.
- Repo nie ma Prettiera - nie formatować istniejących plików; dopasować styl otoczenia.
- Commit: `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; push: `GCM_INTERACTIVE=always GIT_TERMINAL_PROMPT=1 git push`.
- Build e2e jak w CI: `OPINIE=1 npm run build`, potem `npx playwright test`.

## Review Focus

1. Oceniający wysyła formularz po zamknięciu okna (stara karta) - serwer odrzuca z komunikatem „Okno ocen jest zamknięte”, nic się nie zapisuje (test w Task 4).
2. Podrobiony formularz: ocena osoby spoza listy oceniającego, ocena samego siebie, ocena spoza 0-10 - serwer odrzuca całość (test w Task 4).
3. Podwójne wysłanie / poprawka w ostatniej minucie - jeden formularz na (projekt, miesiąc, oceniający), druga wysyłka nadpisuje pierwszą (test w Task 4).
4. Osoba, której nikt nie ma oceniać (np. Team w pionie bez CZ) - brak wyniku, w podglądzie macierzy ostrzeżenie dla projektowca (test w Task 1 i Task 8).
5. Cron uruchomiony dwa razy jednego dnia albo pominięty dzień - maile nie wychodzą podwójnie, wyniki liczą się najpóźniej przy pierwszym uruchomieniu od 6. dnia (test w Task 9).

---

## Struktura plików

```
src/lib/sm/zasady.ts         czysta logika: aktywni w miesiącu, kto kogo ocenia, mnożnik, liczenie wyników
src/lib/sm/kalendarz.ts      czysta logika: okno miesiąca, bieżące okno, akcje crona, miesiące projektu
src/lib/sm/db.ts             interfejs Db + getDb() (Neon / PGlite / null)
src/lib/sm/migracje.ts       schemat jako lista migracji + migruj(db)
src/lib/sm/repo-projekty.ts  projekty, skład, pytania (CRUD)
src/lib/sm/repo-oceny.ts     formularz oceniającego: odczyt, zapis z walidacją, status oddania
src/lib/sm/repo-wyniki.ts    liczenie i zapis wyników, przeliczenie z historią, widoki pełny/KG
src/lib/sm/dostep.ts         uprawnienia (projektowiec, KG projektu)
src/lib/sm/powiadomienia.ts  maile przez Apps Script (bramka wersji skryptu)
src/lib/sm/cron.ts           uruchomCron(db, now, mailer) - idempotentny
src/app/actions/sm.ts        akcje serwera
src/app/api/cron/sm/route.ts endpoint crona (CRON_SECRET)
src/app/api/sm/test-seed/route.ts  seed do e2e (tylko PGlite + SM_TEST_SEED=1)
src/app/[locale]/strefa-dzialacza/oceny/...                 oceniający + KG
src/app/[locale]/strefa-dzialacza/system-motywacyjny/...    projektowiec + superadmin
src/components/sm/*          wyspy formularzy i widoki
scripts/sm-migrate.mjs       migracje na produkcyjnej bazie
```

---

### Task 1: Zasady - kto kogo ocenia i liczenie wyników

**Files:**
- Create: `src/lib/sm/zasady.ts`
- Test: `src/lib/sm/zasady.test.ts`

**Interfaces:**
- Produces:
  - `type Funkcja = "kg" | "wice" | "cz" | "team" | "zewnetrzny"`
  - `type Skala = "male" | "srednie" | "wieksze" | "duze"`
  - `type Miesiac = string` (format `"YYYY-MM"`)
  - `interface CzlonekOkres { id: string; email: string; imieNazwisko: string; funkcja: Funkcja; pion: string | null; odMiesiaca: Miesiac; doMiesiaca: Miesiac | null }`
  - `type Czlonek = Omit<CzlonekOkres, "odMiesiaca" | "doMiesiaca">`
  - `aktywniWMiesiacu(okresy: CzlonekOkres[], m: Miesiac): Czlonek[]` - `odMiesiaca <= m` i (`doMiesiaca` null albo `m <= doMiesiaca`)
  - `kogoOcenia(oceniajacy: Czlonek, wszyscy: Czlonek[]): Czlonek[]` - kolejność: KG, Wice KG, CZ, Team, a w grupie alfabetycznie po `imieNazwisko`
  - `interface Mnoznik { skala: Skala; grupa: "kg" | "zarzad" | "team"; zwykly: number; finalowy: number | null }` (`zwykly: null` niedozwolone; brak wiersza = brak mnożnika)
  - `mnoznikDla(funkcja: Funkcja, skala: Skala, finalowy: boolean, tabela: Mnoznik[]): number | null`
  - `interface FormularzOcen { oceniajacyId: string; oceny: Record<string, number>; wyroznienieId: string | null }`
  - `interface Wynik { czlonekId: string; srednia: number | null; punktyDodatkowe: number; mnoznik: number | null; polowa: boolean; wynik: number | null; ukarany: boolean; liczbaOcen: number }`
  - `policzWyniki(p: { wszyscy: Czlonek[]; formularze: FormularzOcen[]; tabela: Mnoznik[]; skala: Skala; finalowy: boolean; polowa: boolean }): Wynik[]`
  - `const MNOZNIKI_DOMYSLNE: Mnoznik[]` - z LEGENDY arkusza (tabela w specu)

- [ ] **Step 1: Napisz testy** (`describe("zasady systemu motywacyjnego")`):
  - `kogoOcenia`: KG → wszyscy Wice i CZ (bez Teamu, bez zewnętrznego); Wice → wszyscy poza sobą i zewnętrznym; CZ pionu „Logistyka” → KG, Wice, pozostali CZ, Team z pionem „Logistyka” (nie Team innego pionu); Team pionu „Logistyka” → CZ „Logistyka”, KG, Wice; zewnętrzny → tylko KG; nikt nie ocenia siebie.
  - `aktywniWMiesiacu`: osoba `od 2026-12 do 2027-02` jest aktywna w `2027-01`, nie w `2027-03`; awans Team→CZ jako dwa okresy daje w danym miesiącu dokładnie jedną funkcję.
  - `mnoznikDla`: średnie/KG/finałowy = 3.2; duże/CZ/zwykły = 2.5; duże/Wice/zwykły = 2.5 (grupa zarząd); małe/CZ/zwykły = 1.0 (fallback na Team, bo małe nie mają zarządu); zewnętrzny = null.
  - `policzWyniki` - przykład z arkusza DA26, wrzesień: KG z ocenami średnio 6.8 w projekcie średnim, miesiąc finałowy → `wynik` 21.76.
  - Kara: A (CZ) nie oddał formularza, B (Team pionu A) ma od KG 9 i od Wice 9 → B dostaje od A ocenę 5, średnia (9+9+5)/3 = 7.67; A: `srednia` 5, `ukarany` true, `punktyDodatkowe` 0 nawet gdy ktoś wyróżnił A.
  - Wyróżnienia się sumują: C wyróżniony przez dwie osoby → `punktyDodatkowe` 4, `wynik` = (średnia + 4) × mnożnik.
  - `polowa: true` → wynik × 0.5.
  - Osoba, której nikt nie ma oceniać → `srednia` null, `wynik` null, `liczbaOcen` 0.
  - Zaokrąglenie wyniku i średniej do 2 miejsc.
- [ ] **Step 2:** `npx vitest run src/lib/sm/zasady.test.ts` → FAIL (moduł nie istnieje).
- [ ] **Step 3: Zaimplementuj** `src/lib/sm/zasady.ts` według interfejsów. Liczenie: dla każdego oceniającego z macierzy (`kogoOcenia`) - jeśli brak formularza, każdy jego oceniany dostaje 5, a on sam jest ukarany; średnia z ocen otrzymanych; `punktyDodatkowe` = 2 × liczba wyróżnień (0 dla ukaranych); `wynik = round2((srednia + punkty) × mnoznik × (polowa ? 0.5 : 1))`.
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Commit** `feat(sm): zasady oceniania i liczenie wyników systemu motywacyjnego`

### Task 2: Kalendarz okien ocen

**Files:**
- Create: `src/lib/sm/kalendarz.ts`
- Test: `src/lib/sm/kalendarz.test.ts`

**Interfaces:**
- Consumes: `Miesiac` (Task 1)
- Produces:
  - `oknoDla(m: Miesiac): { otwarcie: Date; zamkniecie: Date }`
  - `biezaceOkno(now: Date): { miesiac: Miesiac; otwarte: boolean }` - `miesiac` = poprzedni miesiąc względem daty w Warszawie; `otwarte` gdy dzień 1-5 (do 23:59:59.999)
  - `type AkcjaCrona = "otwarcie" | "przypomnienie" | "wyniki"`
  - `akcjeCrona(now: Date): AkcjaCrona[]` - dni 1-3 → `otwarcie`; dni 4-5 → `przypomnienie`; dzień ≥ 6 → `wyniki` (kilka dni na nadrobienie pominiętego uruchomienia; idempotencję zapewnia Task 9 - decyzja z przeglądu Task 9, 29.11.2026)
  - `miesiaceProjektu(start: Miesiac, final: Miesiac): Miesiac[]`
  - `nazwaMiesiaca(m: Miesiac, locale: "pl" | "en"): string` - „grudzień 2026” / „December 2026” (mianownik)

- [ ] **Step 1: Testy:** `oknoDla("2026-12")` → otwarcie `2026-12-31T23:00:00.000Z`, zamknięcie `2027-01-05T22:59:59.999Z`; `oknoDla("2027-03")` (zmiana czasu) → otwarcie `2027-03-31T22:00:00.000Z`; `biezaceOkno(new Date("2027-01-05T22:30:00Z"))` → `{ miesiac: "2026-12", otwarte: true }`; `biezaceOkno(new Date("2027-01-05T23:30:00Z"))` → `{ miesiac: "2026-12", otwarte: false }`; `akcjeCrona` dla 1, 4, 5, 6, 20 stycznia; `miesiaceProjektu("2026-11","2027-02")` → 4 miesiące; `nazwaMiesiaca("2026-12","pl")` → „grudzień 2026”.
- [ ] **Step 2:** `npx vitest run src/lib/sm/kalendarz.test.ts` → FAIL.
- [ ] **Step 3:** Implementacja na `Intl.DateTimeFormat` ze strefą `Europe/Warsaw` (wzór: `todayInWarsaw` w `src/lib/russ.ts`); przesunięcie strefy liczone dla konkretnej daty (CET/CEST).
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Commit** `feat(sm): kalendarz okien ocen (Europe/Warsaw)`

### Task 3: Baza - interfejs, schemat, migracje

**Files:**
- Create: `src/lib/sm/db.ts`, `src/lib/sm/migracje.ts`, `scripts/sm-migrate.mjs`, `src/lib/sm/testowa-baza.ts` (pomocnik testów)
- Modify: `package.json` (zależności, skrypt `sm:migrate`), `next.config.ts` (`serverExternalPackages: ["@electric-sql/pglite"]`)
- Test: `src/lib/sm/migracje.test.ts`

**Interfaces:**
- Produces:
  - `interface Db { query<T = Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>; transaction<T>(fn: (tx: Pick<Db, "query">) => Promise<T>): Promise<T> }`
  - `getDb(): Promise<Db | null>` - `DATABASE_URL` → Neon `Pool` (`@neondatabase/serverless`); inaczej `SM_PGLITE_DIR` → PGlite w tym katalogu (dynamiczny import, tylko dev/test); inaczej `null` (panel pokazuje „System ocen nie jest jeszcze włączony”). Instancja leniwa, jedna na proces; PGlite migrowany przy pierwszym użyciu.
  - `migruj(db: Db): Promise<void>` - tabela `sm_migracje(id text primary key, wykonano timestamptz)`, migracje z `MIGRACJE: { id: string; sql: string }[]` wykonywane po kolei, każda w transakcji.
  - `nowaBazaTestowa(): Promise<Db>` - PGlite w pamięci po `migruj` (tylko testy).
- Tabele (migracja `001_init`): `sm_projekty` (z `utworzono_przez` = e-mail projektowca), `sm_czlonkowie` (okresy), `sm_pytania` (`czlonek_id` null = pytanie końcowe; `typ` `tekst|skala`), `sm_formularze` (unikat `projekt_id, miesiac, oceniajacy_id`), `sm_oceny` (`ocena int check 0..10`, PK `formularz_id, oceniany_id`), `sm_odpowiedzi` (kopia treści pytania), `sm_wyniki` (PK `projekt_id, miesiac, czlonek_id`), `sm_przeliczenia` (kto, kiedy), `sm_mnozniki` (PK `skala, grupa`; seed = `MNOZNIKI_DOMYSLNE`), `sm_wysylki` (unikat `projekt_id, miesiac, rodzaj`). Klucze `uuid default gen_random_uuid()`, `miesiac` jako `text` `YYYY-MM` z check na format.

- [ ] **Step 1:** `npm i @neondatabase/serverless` i `npm i -D @electric-sql/pglite`.
- [ ] **Step 2: Test:** `nowaBazaTestowa()` tworzy wszystkie tabele; drugie `migruj` nic nie zmienia (idempotencja); `sm_mnozniki` ma 11 wierszy (małe bez zarządu) i `duze/kg/finalowy` = 6.0; insert oceny 11 rzuca błąd (check).
- [ ] **Step 3:** `npx vitest run src/lib/sm/migracje.test.ts` → FAIL.
- [ ] **Step 4:** Implementacja `db.ts`, `migracje.ts`, `testowa-baza.ts`; `scripts/sm-migrate.mjs` łączy się przez `DATABASE_URL` i woła `migruj` (uruchamiane `npm run sm:migrate` po `vercel env pull`).
- [ ] **Step 5:** test → PASS; `npx tsc --noEmit -p .` czysto; `OPINIE=1 npm run build` przechodzi bez `DATABASE_URL`.
- [ ] **Step 6: Commit** `feat(sm): baza Neon/PGlite, schemat i migracje`

### Task 4: Projekty, skład i formularz oceniającego

**Files:**
- Create: `src/lib/sm/repo-projekty.ts`, `src/lib/sm/repo-oceny.ts`
- Test: `src/lib/sm/repo-oceny.test.ts`, `src/lib/sm/repo-projekty.test.ts`

**Interfaces:**
- Consumes: `Db`, `nowaBazaTestowa` (Task 3); `aktywniWMiesiacu`, `kogoOcenia`, typy (Task 1); `oknoDla`, `biezaceOkno` (Task 2)
- Produces:
  - `interface Projekt { id: string; nazwa: string; skala: Skala; startMiesiac: Miesiac; startWPolowie: boolean; finalMiesiac: Miesiac }`
  - `listaProjektow(db): Promise<Projekt[]>`, `projekt(db, id): Promise<Projekt | null>`, `zapiszProjekt(db, dane: Omit<Projekt,"id"> & { id?: string }, kto: string): Promise<string>`
  - `skladProjektu(db, projektId): Promise<CzlonekOkres[]>`, `dodajCzlonka(db, projektId, c: Omit<CzlonekOkres,"id">): Promise<string>`, `zakonczOkres(db, czlonekId, doMiesiaca: Miesiac): Promise<void>`
  - `interface Pytanie { id: string; czlonekId: string | null; tresc: string; typ: "tekst" | "skala"; kolejnosc: number }`; `pytania(db, projektId)`, `zapiszPytanie(db, projektId, p: Omit<Pytanie,"id"> & { id?: string }, now: Date): Promise<{ ok: true; id: string } | { ok: false; blad: "okno_otwarte" }>`, `usunPytanie(db, id, now: Date): Promise<{ ok: boolean }>` - zmiana pytań zablokowana, gdy okno projektu jest otwarte (spec: „możliwe do zmiany do otwarcia okna danego miesiąca”); odpowiedzi i tak przechowują kopię treści pytania
  - `projektyDoOceny(db, email: string, m: Miesiac): Promise<{ projekt: Projekt; ja: Czlonek; oddano: boolean }[]>` - tylko projekty, w których `m` mieści się w `miesiaceProjektu` i osoba jest aktywna
  - `interface FormularzWidok { projekt: Projekt; miesiac: Miesiac; ja: Czlonek; oceniani: Czlonek[]; pytaniaOsob: Pytanie[]; pytaniaKoncowe: Pytanie[]; zapisane: { oceny: Record<string, { ocena: number; uzasadnienie: string }>; wyroznienieId: string | null; komentarz: string; odpowiedzi: Record<string, string> } | null; otwarte: boolean; zamkniecie: Date }`
  - `formularzDla(db, projektId, email, now: Date): Promise<FormularzWidok | null>` (null = osoba nie ocenia w tym projekcie w bieżącym oknie)
  - `interface ZgloszenieOcen { oceny: { ocenianyId: string; ocena: number; uzasadnienie: string }[]; wyroznienieId: string | null; komentarz: string; odpowiedzi: { pytanieId: string; ocenianyId: string | null; odpowiedz: string }[] }`
  - `zapiszFormularz(db, projektId, email, z: ZgloszenieOcen, now: Date): Promise<{ ok: true } | { ok: false; blad: "zamkniete" | "nie_oceniasz" | "zla_lista" | "zla_ocena" }>` - w transakcji; upsert formularza i podmiana ocen/odpowiedzi
  - `statusOddania(db, projektId, m): Promise<{ czlonek: Czlonek; oddano: boolean; wyslano: Date | null }[]>`

- [ ] **Step 1: Testy** (`repo-oceny.test.ts`, fixture: projekt „Mosty” duży, KG, Wice, 2 CZ w pionach „Logistyka”/„PR”, po 2 osoby Team, zewnętrzny; `now` = `2027-01-03T10:00:00+01:00`):
  - `formularzDla` dla Team „Logistyka” zwraca dokładnie KG, Wice, CZ „Logistyka”.
  - Po zamknięciu okna (`now` = 6 stycznia) `zapiszFormularz` → `{ ok:false, blad:"zamkniete" }` i nic nie ma w `sm_formularze`.
  - Ocena osoby spoza listy albo siebie → `"zla_lista"`; ocena 11 albo 7.5 → `"zla_ocena"`; brak oceny dla osoby z listy → `"zla_lista"`; nic nie zapisane.
  - Dwukrotny zapis → jeden wiersz w `sm_formularze`, oceny z drugiego zapisu.
  - Wyróżnienie spoza listy ocenianych → `"zla_lista"`.
  - `statusOddania` pokazuje `oddano` tylko dla osób z formularzem.
  - `projektyDoOceny` nie zwraca projektu, którego miesiąc finałowy już minął.
  - (`repo-projekty.test.ts`) `zapiszPytanie` w otwartym oknie → `"okno_otwarte"`; 10 stycznia → zapis przechodzi.
- [ ] **Step 2:** `npx vitest run src/lib/sm/repo-` → FAIL.
- [ ] **Step 3:** Implementacja obu repozytoriów (`import "server-only"`; walidacja listy przez `kogoOcenia` na składzie aktywnym w miesiącu okna).
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Commit** `feat(sm): projekty, skład i zapis formularzy ocen z walidacją`

### Task 5: Wyniki - liczenie, przeliczenie z historią, widoki

**Files:**
- Create: `src/lib/sm/repo-wyniki.ts`
- Test: `src/lib/sm/repo-wyniki.test.ts`

**Interfaces:**
- Consumes: Task 1 (`policzWyniki`, `mnoznikDla`), Task 3, Task 4 (`skladProjektu`, `projekt`)
- Produces:
  - `policzIZapisz(db, projektId, m: Miesiac, kto: string): Promise<void>` - liczy z formularzy, podmienia `sm_wyniki` dla (projekt, miesiąc), dopisuje `sm_przeliczenia`
  - `interface WierszWyniku { czlonek: Czlonek; wynik: Wynik; oceny: { od: Czlonek | null; ocena: number; uzasadnienie: string; zastepcza: boolean }[]; odpowiedzi: { pytanie: string; odpowiedz: string; od: Czlonek | null }[] }`
  - `interface WynikiProjektu { wiersze: WierszWyniku[]; komentarze: { od: Czlonek | null; tekst: string }[]; sondaz: { pytanie: string; odpowiedz: string; od: Czlonek | null }[] }`
  - `wynikiPelne(db, projektId, m): Promise<(WynikiProjektu & { przeliczenia: { kto: string; kiedy: Date }[] }) | null>` (null = nie policzono)
  - `wynikiDlaKg(db, projektId, m, kgEmail: string): Promise<WynikiProjektu | null>` - bez wiersza KG, `od: null` wszędzie, bez odpowiedzi o KG
  - `mnozniki(db): Promise<Mnoznik[]>`, `zapiszMnoznik(db, m: Mnoznik): Promise<void>`

- [ ] **Step 1: Testy:** wynik zapisany zgadza się z `policzWyniki` (przykład 21.76); ponowne `policzIZapisz` po korekcie składu zmienia wynik i dodaje drugi wpis w `przeliczenia`; `wynikiDlaKg` nie zawiera wiersza KG, żadne `od` nie jest ustawione, w odpowiedziach brak pytań o KG; `wynikiPelne` zwraca nazwiska oceniających i oznacza oceny zastępcze 5 (`zastepcza: true`).
- [ ] **Step 2:** `npx vitest run src/lib/sm/repo-wyniki.test.ts` → FAIL.
- [ ] **Step 3:** Implementacja.
- [ ] **Step 4:** test → PASS.
- [ ] **Step 5: Commit** `feat(sm): wyniki miesiąca, przeliczenie z historią, widok KG bez własnego wiersza`

### Task 6: Dostęp i akcje serwera

**Files:**
- Create: `src/lib/sm/dostep.ts`, `src/app/actions/sm.ts`
- Modify: `src/lib/panel.ts` (kafelki)
- Test: `src/lib/sm/dostep.test.ts`

**Interfaces:**
- Consumes: `getAccess`, `canSee` (`src/lib/access.ts`, `src/lib/roles-core.ts`); Tasks 3-5
- Produces:
  - `SM_PROJEKTOWCY: RoleId[] = ["projekty"]` (superadmin przechodzi przez `canSee`)
  - `jestProjektowcem(access: Pick<Access,"isSuperadmin"|"roles">): boolean`
  - `czyKgProjektu(db, projektId, email, m): Promise<boolean>`
  - Akcje (każda: `getAccess()` → brak sesji `{status:"unauthorized"}`; brak uprawnień `{status:"forbidden"}`; `getDb()` null → `{status:"not_configured"}`):
    - `wyslijOceny(projektId: string, z: ZgloszenieOcen): Promise<{status:"ok"} | {status:"zamkniete"|"nie_oceniasz"|"zla_lista"|"zla_ocena"|"unauthorized"|"not_configured"|"error"}>` - e-mail tylko z sesji, nigdy z danych formularza
    - projektowiec: `zapiszProjektAkcja(formData)`, `dodajCzlonkaAkcja(formData)`, `zakonczOkresAkcja(formData)`, `zapiszPytanieAkcja(formData)`, `usunPytanieAkcja(formData)`, `przeliczMiesiacAkcja(projektId, m)`, `przypomnijTerazAkcja(projektId)`
    - superadmin: `zapiszMnoznikAkcja(formData)`
  - Kafelki w `panelTiles`: „Oceny miesięczne” (`internal: "/strefa-dzialacza/oceny"`, bez ról), „System motywacyjny” (`internal: "/strefa-dzialacza/system-motywacyjny"`, `roles: SM_PROJEKTOWCY`); ikony w `public/strefa/` zgodne z istniejącymi.

- [ ] **Step 1: Testy:** `jestProjektowcem` - superadmin true, rola `projekty` true, `zarzad` false; `czyKgProjektu` true tylko dla KG aktywnego w miesiącu; test panelu (istniejący `panel.test`) uzupełniony o widoczność nowych kafelków.
- [ ] **Step 2:** testy → FAIL; **Step 3:** implementacja; **Step 4:** `npx vitest run` → PASS, `npx tsc --noEmit -p .` czysto.
- [ ] **Step 5: Commit** `feat(sm): uprawnienia, akcje serwera i kafelki w Strefie`

### Task 7: Ekran oceniającego (formularz)

**Files:**
- Create: `src/app/[locale]/strefa-dzialacza/oceny/page.tsx`, `src/app/[locale]/strefa-dzialacza/oceny/[projektId]/page.tsx`, `src/components/sm/FormularzOcen.tsx` (wyspa), `src/components/sm/sm.module.css`, `src/app/api/sm/test-seed/route.ts`, `tests/sm-oceny.spec.ts`
- Modify: `messages/pl.json`, `messages/en.json` (przestrzeń `sm`), `playwright.config.ts` (env: `SM_PGLITE_DIR` w katalogu tymczasowym, `SM_TEST_SEED: "1"`, `SM_NOW: "2027-01-03T10:00:00+01:00"`), `src/i18n/client-namespaces.generated.ts` (przez `npm run i18n:namespaces`)

**Interfaces:**
- Consumes: Task 4 (`projektyDoOceny`, `formularzDla`), Task 6 (`wyslijOceny`), Task 2 (`nazwaMiesiaca`)
- Produces:
  - Czas „teraz” w kodzie panelu: `smNow(): Date` w `src/lib/sm/db.ts` - `SM_NOW` tylko gdy ustawione `SM_PGLITE_DIR`, inaczej `new Date()`
  - `POST /api/sm/test-seed` - 404, jeśli nie (`SM_PGLITE_DIR` i `SM_TEST_SEED === "1"`); inaczej czyści tabele i wstawia fixture z Task 4 (KG `kg@samorzad.ue.wroc.pl`, Team `team1@…` itd.)
  - Strona listy: projekty do oceny w bieżącym oknie, stan „oddane / do oddania”, termin; poza oknem: „Następne oceny od 1 [miesiąc]”; brak projektów: „Nie oceniasz w żadnym projekcie w tym miesiącu.”; brak bazy: „System ocen nie jest jeszcze włączony.”; notka o danych: „Oceny przechowujemy w bazie danych w Unii Europejskiej. Widzą je tylko projektowiec, Koordynator projektu i administrator Strefy - osoba oceniana ich nie widzi.” (pl/en)
  - Formularz jak makieta w specu: skala 0-10 jako grupa radiowa (`fieldset`/`legend` z imieniem i funkcją), uzasadnienie, pytania projektowca przy osobach, wyróżnienie (select z ocenianych), pytania końcowe, komentarz, „Wyślij oceny” / po wysłaniu „Oceny oddane - możesz je poprawić do [data]”; po zamknięciu tylko odczyt.
  - Strony: `requireAccess(locale)`; `formularzDla` null → `notFound()`.

- [ ] **Step 1: Test e2e** `tests/sm-oceny.spec.ts` (sesja jak w `tests/kaizen.spec.ts`, `beforeEach` POST `/api/sm/test-seed`):
  - Team „Logistyka” widzi w formularzu dokładnie 3 osoby (KG, Wice, CZ „Logistyka”), nie widzi innych Teamów.
  - Wysłanie bez oceny jednej osoby → komunikat błędu przy polu, nic nie zapisane; poprawne wysłanie → „Oceny oddane”; ponowne wejście pokazuje zapisane wartości.
  - Osoba spoza projektu wchodząca pod adres formularza → 404.
  - Niezalogowany → przekierowanie do `/pl/strefa-dzialacza`.
  - axe na liście i formularzu bez naruszeń, 1440 i 375 px, brak poziomego przewijania.
  - Odpowiedź strony formularza ma nagłówek `Cache-Control` z `private` albo `no-store`.
- [ ] **Step 2:** `OPINIE=1 npm run build && npx playwright test tests/sm-oceny.spec.ts` → FAIL.
- [ ] **Step 3:** Implementacja stron, wyspy, tekstów pl/en, seeda; `npm run i18n:namespaces`.
- [ ] **Step 4:** test → PASS; `npx playwright test` (cały zestaw) → bez nowych porażek.
- [ ] **Step 5: Commit** `feat(sm): formularz miesięcznych ocen w Strefie`

### Task 8: Panel projektowca, widok KG i mnożniki

**Files:**
- Create: `src/app/[locale]/strefa-dzialacza/system-motywacyjny/page.tsx` (lista + nowy projekt), `.../system-motywacyjny/[projektId]/page.tsx` (dane, skład, pytania, podgląd macierzy, status okna, wyniki miesięcy), `.../system-motywacyjny/mnozniki/page.tsx` (superadmin), `src/app/[locale]/strefa-dzialacza/oceny/[projektId]/wyniki/page.tsx` (KG), komponenty w `src/components/sm/`, `tests/sm-panel.spec.ts`
- Modify: `messages/pl.json`, `messages/en.json`

**Interfaces:**
- Consumes: Tasks 4-6
- Produces:
  - Podgląd macierzy: `kogoOcenia` dla każdej osoby aktywnej w wybranym miesiącu; osoba z zerem oceniających oznaczona ostrzeżeniem „Nikt nie ocenia tej osoby - sprawdź pion i funkcję.”
  - Tabela wyników jak w arkuszu: osoba, średnia, punkty dodatkowe, mnożnik, wynik; oznaczenia „kara: brak ocen” i „ocena zastępcza 5”; rozwijane uzasadnienia, odpowiedzi sondażowe, komentarze; „Przelicz miesiąc ponownie” z listą przeliczeń (kto, kiedy).
  - Status okna: kto oddał / nie oddał, „Przypomnij teraz” (tylko w otwartym oknie).
  - Widok KG: `wynikiDlaKg`, dostęp tylko gdy `czyKgProjektu`; inaczej `notFound()`.
  - Strony projektowca: `requireAccess(locale, SM_PROJEKTOWCY)`; mnożniki: `requireAccess(locale, ["superadmin"])`.

- [ ] **Step 1: Test e2e** `tests/sm-panel.spec.ts` (seed z Task 7, superadmin = `kontakt@samorzad.ue.wroc.pl`):
  - Superadmin zakłada projekt, dodaje osobę Team w pionie bez CZ → w podglądzie macierzy ostrzeżenie „Nikt nie ocenia tej osoby”.
  - Po seedzie z oddanymi formularzami i `SM_NOW` po zamknięciu (`2027-01-07`) projektowiec widzi tabelę wyników z liczbą 21.76 w fixture (KG, średnie, finałowy) - fixture dobrana pod ten przykład.
  - KG (`kg@…`) na stronie wyników nie widzi swojego wiersza ani nazwisk oceniających; Team pod tym adresem → 404; Działacz bez roli pod `/strefa-dzialacza/system-motywacyjny` → przekierowanie.
  - axe bez naruszeń na panelu i wynikach, 1440 i 375 px.
- [ ] **Step 2:** test → FAIL; **Step 3:** implementacja; **Step 4:** test → PASS, cały `npx playwright test` bez nowych porażek.
- [ ] **Step 5: Commit** `feat(sm): panel projektowca, wyniki dla KG i mnożniki`

### Task 9: Powiadomienia i cron

**Files:**
- Create: `docs/apps-script/Powiadomienia-SM.gs` (osobny projekt Apps Script), `src/lib/sm/powiadomienia.ts`, `src/lib/sm/cron.ts`, `src/app/api/cron/sm/route.ts`, `src/components/sm/PrzypomnijTeraz.tsx`
- Modify: `vercel.json` (`"crons": [{ "path": "/api/cron/sm", "schedule": "0 21 * * *" }]`), `src/app/actions/sm.ts` (`przypomnijTerazAkcja`), strona projektu projektowca (przycisk w slocie `akcjaPrzypomnienia` w `StatusOkna`), `messages/pl.json`, `messages/en.json`
- **Nie zmieniać:** `docs/apps-script/Code.gs`, `src/lib/kaizen.ts` (decyzja 29.11.2026 - osobny skrypt)
- Test: `src/lib/sm/powiadomienia.test.ts`, `src/lib/sm/cron.test.ts`

**Interfaces:**
- Consumes: Task 2 (`akcjeCrona`, `biezaceOkno`, `oknoDla`, `wynikiDostepne`, `nazwaMiesiaca`, `miesiaceProjektu`), Tasks 4-5, Task 8 (`StatusOkna` slot)
- Produces:
  - `interface Mail { do: string; temat: string; tresc: string; link: string }`
  - `interface Mailer { wyslij(maile: Mail[]): Promise<{ wyslane: number; bledy: string[] }> }` - jedna paczka = jedno żądanie
  - `mailerSm(): Mailer | null` - null bez `SM_APPS_SCRIPT_URL`/`SM_APPS_SCRIPT_SECRET`; POST `{ secret, maile }` (timeout 60 s), odpowiedź `{ ok, wyslane, bledy }`
  - `mailOtwarcie(...)`, `mailPrzypomnienie(...)`, `mailWyniki(...)` - czyste budowniczki treści (pl)
  - `uruchomCron(db: Db, now: Date, mailer: Mailer | null): Promise<{ wyslane: number; policzone: number }>` - idempotentny (`sm_wysylki`, claim-then-act)
  - `autoryzujCron(naglowek: string | null, sekret: string | undefined): boolean`
  - `GET /api/cron/sm` - 401 bez `Authorization: Bearer ${CRON_SECRET}`; `getDb()` null → 200 `{ skipped: true }`
  - `Powiadomienia-SM.gs`: `doPost` przyjmuje tylko zgodny sekret i listę ≤ 300 maili; każdy adres musi kończyć się na `@samorzad.ue.wroc.pl`; wysyła MailApp z konta Samorządu; zwraca `{ ok, wyslane, bledy }`; funkcja `testPowiadomien()` do uruchomienia w edytorze

- [ ] **Step 1: Testy** (PGlite + mailer w pamięci): 1 stycznia → maile „otwarcie” do wszystkich oceniających (jedna paczka); drugie uruchomienie tego samego dnia → 0 nowych; 4 stycznia → przypomnienie tylko do osób bez formularza; 6 stycznia → wyniki policzone i mail do KG i projektowca; pominięty 6, uruchomienie 7 → wyniki policzone; projekt po miesiącu finałowym → nic; mailer null → wyniki liczą się, slot otwarcia/przypomnienia nie jest zajęty; wyniki nigdy w otwartym oknie; `autoryzujCron` przypadki.
- [ ] **Step 2:** `npx vitest run src/lib/sm/cron.test.ts src/lib/sm/powiadomienia.test.ts` → FAIL.
- [ ] **Step 3:** Implementacja + `Powiadomienia-SM.gs` + `vercel.json` + przycisk „Przypomnij teraz”; sprawdzenie składni `.gs` przez `node -e "new Function(...)"`.
- [ ] **Step 4:** testy → PASS; `OPINIE=1 npm run build` → OK; `npx playwright test tests/sm.spec.ts` → PASS.
- [ ] **Step 5: Commit** `feat(sm): przypomnienia, mail z wynikami i codzienny cron`

### Task 10: Wdrożenie (z udziałem Mikołaja)

**Files:**
- Modify: `docs/WRZUC-TUTAJ.md` (sekcja „System motywacyjny - włączenie”), `docs/JAK-EDYTOWAC.md` (sekcja dla projektowca: zakładanie projektu, skład, pytania, wyniki, przeliczenie)
- Create: `docs/sm-informacja-dla-iod.md` (krótka informacja dla Inspektora Ochrony Danych: jakie dane, cel, gdzie przechowywane - Neon, region UE, kto ma dostęp, jak długo)

- [ ] **Step 1:** Dokumentacja jak wyżej (dla Mikołaja i projektowca, prostym językiem).
- [ ] **Step 2 (Mikołaj):** podłączenie Neon w panelu Vercela (Marketplace → Neon → projekt strony, region Frankfurt) albo `vercel integration add neon`; dodanie zmiennej `CRON_SECRET` (losowy ciąg) w Vercelu; nowy projekt Apps Script z `docs/apps-script/Powiadomienia-SM.gs` na koncie Samorządu, wdrożenie jako aplikacja internetowa, zmienne `SM_APPS_SCRIPT_URL` i `SM_APPS_SCRIPT_SECRET` w Vercelu.
- [ ] **Step 3:** `vercel env pull .env.local --yes`, `npm run sm:migrate` → migracje na produkcji; sprawdzenie w panelu, że `/strefa-dzialacza/system-motywacyjny` działa z bazą.
- [ ] **Step 4:** Commit dokumentacji + push; smoke test na produkcji: założenie testowego projektu, podgląd macierzy, usunięcie.
- [ ] **Step 5:** Przypomnienie dla Mikołaja: wysłać `docs/sm-informacja-dla-iod.md` do IOD przed 1 stycznia 2027; pierwszy prawdziwy projekt założyć przed oknem 1-5 stycznia.
