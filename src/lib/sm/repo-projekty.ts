// Repozytorium projektów systemu motywacyjnego: projekty, skład (osoby w okresach)
// i pytania projektowca. Serwerowe wyłącznie - patrz uwaga w db.ts.
import "server-only";
import type { Db } from "./db";
import { miesiaceProjektu } from "./kalendarz";
import { oknoProjektu } from "./okno-projektu";
import type { CzlonekOkres, Funkcja, Miesiac, Skala } from "./zasady";

export interface Projekt {
  id: string;
  nazwa: string;
  skala: Skala;
  startMiesiac: Miesiac;
  startWPolowie: boolean;
  finalMiesiac: Miesiac;
}

interface WierszProjektu {
  id: string;
  nazwa: string;
  skala: Skala;
  miesiac_startu: Miesiac;
  start_w_polowie: boolean;
  miesiac_finalowy: Miesiac;
}

function projektZWiersza(w: WierszProjektu): Projekt {
  return {
    id: w.id,
    nazwa: w.nazwa,
    skala: w.skala,
    startMiesiac: w.miesiac_startu,
    startWPolowie: w.start_w_polowie,
    finalMiesiac: w.miesiac_finalowy,
  };
}

const KOLUMNY_PROJEKTU = "id, nazwa, skala, miesiac_startu, start_w_polowie, miesiac_finalowy";

export async function listaProjektow(db: Db): Promise<Projekt[]> {
  const wiersze = await db.query<WierszProjektu>(
    `select ${KOLUMNY_PROJEKTU} from sm_projekty order by miesiac_startu desc, nazwa`,
  );
  return wiersze.map(projektZWiersza);
}

export async function projekt(db: Db, id: string): Promise<Projekt | null> {
  const wiersze = await db.query<WierszProjektu>(`select ${KOLUMNY_PROJEKTU} from sm_projekty where id = $1`, [id]);
  return wiersze[0] ? projektZWiersza(wiersze[0]) : null;
}

export async function zapiszProjekt(
  db: Db,
  dane: Omit<Projekt, "id"> & { id?: string },
  kto: string,
): Promise<string> {
  if (dane.id) {
    await db.query(
      `update sm_projekty
       set nazwa = $2, skala = $3, miesiac_startu = $4, start_w_polowie = $5,
           miesiac_finalowy = $6, zaktualizowano_o = now()
       where id = $1`,
      [dane.id, dane.nazwa, dane.skala, dane.startMiesiac, dane.startWPolowie, dane.finalMiesiac],
    );
    return dane.id;
  }

  const [wiersz] = await db.query<{ id: string }>(
    `insert into sm_projekty (nazwa, skala, miesiac_startu, start_w_polowie, miesiac_finalowy, utworzono_przez)
     values ($1, $2, $3, $4, $5, $6)
     returning id`,
    [dane.nazwa, dane.skala, dane.startMiesiac, dane.startWPolowie, dane.finalMiesiac, kto],
  );
  if (!wiersz) throw new Error("zapiszProjekt: insert nie zwrócił id");
  return wiersz.id;
}

interface WierszCzlonka {
  id: string;
  email: string;
  imie_nazwisko: string;
  funkcja: Funkcja;
  pion: string | null;
  od_miesiaca: Miesiac;
  do_miesiaca: Miesiac | null;
}

function czlonekOkresZWiersza(w: WierszCzlonka): CzlonekOkres {
  return {
    id: w.id,
    email: w.email,
    imieNazwisko: w.imie_nazwisko,
    funkcja: w.funkcja,
    pion: w.pion,
    odMiesiaca: w.od_miesiaca,
    doMiesiaca: w.do_miesiaca,
  };
}

export async function skladProjektu(db: Db, projektId: string): Promise<CzlonekOkres[]> {
  const wiersze = await db.query<WierszCzlonka>(
    `select id, email, imie_nazwisko, funkcja, pion, od_miesiaca, do_miesiaca
     from sm_czlonkowie where projekt_id = $1`,
    [projektId],
  );
  return wiersze.map(czlonekOkresZWiersza);
}

// Sentinel "bez końca" - pozwala porównywać `doMiesiaca === null` (żaden
// koniec) z konkretnymi miesiącami przez proste porównanie leksykograficzne
// stringów "YYYY-MM" (rok/miesiąc o stałej szerokości sortują się tak samo
// jak liczby). "9999-12" jest później niż każdy realny miesiąc projektu.
const BEZ_KONCA: Miesiac = "9999-12";

/** Czy dwa okresy [od1,do1] i [od2,do2] (do = null -> bez końca) się nakładają - WŁĄCZNIE z końcami (sąsiadujące okresy, np. do=2027-01 i od=2027-02, się NIE nakładają). */
function okresyNakladajaSie(
  od1: Miesiac,
  do1: Miesiac | null,
  od2: Miesiac,
  do2: Miesiac | null,
): boolean {
  const koniec1 = do1 ?? BEZ_KONCA;
  const koniec2 = do2 ?? BEZ_KONCA;
  return od1 <= koniec2 && od2 <= koniec1;
}

/**
 * Dodaje osobę do składu projektu. Odrzuca, gdy jej okres nakłada się z
 * innym okresem TEGO SAMEGO e-maila w TYM SAMYM projekcie (dopasowanie e-maila
 * bez względu na wielkość liter) - specyfikacja: „jedna funkcja (i jeden
 * pion) na osobę w danym miesiącu”. Sąsiadujące okresy (stary kończy się w
 * miesiącu X, nowy zaczyna się w X+1) są dozwolone - to właśnie sposób na
 * zmianę funkcji w trakcie projektu (zakończenie starego okresu + nowy okres
 * od następnego miesiąca).
 */
export async function dodajCzlonka(
  db: Db,
  projektId: string,
  c: Omit<CzlonekOkres, "id">,
): Promise<{ ok: true; id: string } | { ok: false; blad: "nakladajace_okresy" }> {
  const istniejacy = await skladProjektu(db, projektId);
  const email = c.email.trim().toLowerCase();
  const nakladaSie = istniejacy.some(
    (o) => o.email.toLowerCase() === email && okresyNakladajaSie(c.odMiesiaca, c.doMiesiaca, o.odMiesiaca, o.doMiesiaca),
  );
  if (nakladaSie) return { ok: false, blad: "nakladajace_okresy" };

  const [wiersz] = await db.query<{ id: string }>(
    `insert into sm_czlonkowie (projekt_id, email, imie_nazwisko, funkcja, pion, od_miesiaca, do_miesiaca)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id`,
    [projektId, c.email, c.imieNazwisko, c.funkcja, c.pion, c.odMiesiaca, c.doMiesiaca],
  );
  if (!wiersz) throw new Error("dodajCzlonka: insert nie zwrócił id");
  return { ok: true, id: wiersz.id };
}

/**
 * Kończy okres danej osoby w składzie od miesiąca `doMiesiaca` (włącznie).
 * Odrzuca nieznane `czlonekId` oraz `doMiesiaca` wcześniejszy niż `odMiesiaca`
 * tej osoby (odwrócony zakres zostawiłby ją bez wyniku w KAŻDYM miesiącu -
 * `aktywniWMiesiacu` filtruje po `odMiesiaca <= m <= doMiesiaca`, co dla
 * `doMiesiaca < odMiesiaca` nie jest prawdziwe dla żadnego `m`).
 */
export async function zakonczOkres(
  db: Db,
  czlonekId: string,
  doMiesiaca: Miesiac,
): Promise<{ ok: true } | { ok: false; blad: "nie_znaleziono" | "zly_zakres" }> {
  const [wiersz] = await db.query<{ od_miesiaca: Miesiac }>(
    "select od_miesiaca from sm_czlonkowie where id = $1",
    [czlonekId],
  );
  if (!wiersz) return { ok: false, blad: "nie_znaleziono" };
  if (doMiesiaca < wiersz.od_miesiaca) return { ok: false, blad: "zly_zakres" };

  await db.query("update sm_czlonkowie set do_miesiaca = $2 where id = $1", [czlonekId, doMiesiaca]);
  return { ok: true };
}

/**
 * Usunięcie wpisu ze składu - na pomyłki (zły adres, zła osoba). Tylko gdy
 * osoba nie ma jeszcze żadnych śladów w ocenach: nie oddała formularza, nikt
 * jej nie ocenił, nie dostała wyróżnienia ani wyniku. Inaczej kasowanie
 * (kaskady w schemacie) zabrałoby historię - wtedy zostaje zakończenie okresu.
 */
export async function usunCzlonka(
  db: Db,
  czlonekId: string,
  opcje: { zOcenami?: boolean } = {},
): Promise<{ ok: true } | { ok: false; blad: "nie_znaleziono" | "ma_oceny" }> {
  const [wiersz] = await db.query<{ id: string }>("select id from sm_czlonkowie where id = $1", [czlonekId]);
  if (!wiersz) return { ok: false, blad: "nie_znaleziono" };

  // Świadome usunięcie razem z ocenami (projektowiec potwierdził): jej
  // formularze, oceny o niej i wyniki znikają kaskadą, wyróżnienia dla niej
  // zerujemy, odpowiedzi o niej tracą wskazanie osoby (set null w schemacie).
  if (opcje.zOcenami) {
    await db.transaction(async (tx) => {
      await tx.query("update sm_formularze set wyroznienie_id = null where wyroznienie_id = $1", [czlonekId]);
      await tx.query("delete from sm_czlonkowie where id = $1", [czlonekId]);
    });
    return { ok: true };
  }

  const [slady] = await db.query<{ ile: number }>(
    `select (
       (select count(*) from sm_formularze where oceniajacy_id = $1 or wyroznienie_id = $1) +
       (select count(*) from sm_oceny where oceniany_id = $1) +
       (select count(*) from sm_wyniki where czlonek_id = $1) +
       (select count(*) from sm_odpowiedzi where oceniany_id = $1)
     )::int as ile`,
    [czlonekId],
  );
  if ((slady?.ile ?? 0) > 0) return { ok: false, blad: "ma_oceny" };

  await db.query("delete from sm_czlonkowie where id = $1", [czlonekId]);
  return { ok: true };
}

/** Usunięcie całego projektu - skład, pytania, formularze, oceny i wyniki znikają kaskadą. */
export async function usunProjekt(db: Db, projektId: string): Promise<{ ok: true } | { ok: false; blad: "nie_znaleziono" }> {
  const usuniete = await db.query<{ id: string }>("delete from sm_projekty where id = $1 returning id", [projektId]);
  return usuniete.length ? { ok: true } : { ok: false, blad: "nie_znaleziono" };
}

export interface Pytanie {
  id: string;
  czlonekId: string | null;
  tresc: string;
  typ: "tekst" | "skala";
  kolejnosc: number;
}

interface WierszPytania {
  id: string;
  czlonek_id: string | null;
  tresc: string;
  typ: "tekst" | "skala";
  kolejnosc: number;
}

function pytanieZWiersza(w: WierszPytania): Pytanie {
  return { id: w.id, czlonekId: w.czlonek_id, tresc: w.tresc, typ: w.typ, kolejnosc: w.kolejnosc };
}

export async function pytania(db: Db, projektId: string): Promise<Pytanie[]> {
  const wiersze = await db.query<WierszPytania>(
    `select id, czlonek_id, tresc, typ, kolejnosc from sm_pytania where projekt_id = $1 order by kolejnosc`,
    [projektId],
  );
  return wiersze.map(pytanieZWiersza);
}

/**
 * Okno projektu otwarte = bieżące okno (wg zegara) jest otwarte I miesiąc tego
 * okna jest jednym z miesięcy trwania projektu (spec: pytania „możliwe do
 * zmiany do otwarcia okna danego miesiąca” - czyli blokada tylko wtedy, gdy
 * okno akurat trwa dla miesiąca, którego projekt dotyczy).
 */
async function oknoProjektuOtwarte(db: Db, projektId: string, now: Date): Promise<boolean> {
  const p = await projekt(db, projektId);
  if (!p) return false;

  // Także runda testowa - pytania zmienione w jej trakcie rozjechałyby się z formularzami.
  const { miesiac, otwarte } = await oknoProjektu(db, projektId, now);
  return otwarte && miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(miesiac);
}

export async function zapiszPytanie(
  db: Db,
  projektId: string,
  p: Omit<Pytanie, "id"> & { id?: string },
  now: Date,
): Promise<{ ok: true; id: string } | { ok: false; blad: "okno_otwarte" | "zly_czlonek" }> {
  if (await oknoProjektuOtwarte(db, projektId, now)) {
    return { ok: false, blad: "okno_otwarte" };
  }

  // Osoba, do której kierowane jest pytanie, musi być członkiem TEGO projektu
  // - inaczej dałoby się przypisać pytanie do kogoś z innego projektu.
  if (p.czlonekId !== null) {
    const [czlonek] = await db.query<{ id: string }>(
      "select id from sm_czlonkowie where id = $1 and projekt_id = $2",
      [p.czlonekId, projektId],
    );
    if (!czlonek) return { ok: false, blad: "zly_czlonek" };
  }

  if (p.id) {
    // "and projekt_id = $6" - bez tego dało się przez podanie cudzego `id`
    // (ale własnego `projektId` w argumencie) zaktualizować pytanie innego
    // projektu. Przy niezgodności update nic nie zmienia (0 wierszy).
    await db.query(
      `update sm_pytania set czlonek_id = $2, tresc = $3, typ = $4, kolejnosc = $5
       where id = $1 and projekt_id = $6`,
      [p.id, p.czlonekId, p.tresc, p.typ, p.kolejnosc, projektId],
    );
    return { ok: true, id: p.id };
  }

  const [wiersz] = await db.query<{ id: string }>(
    `insert into sm_pytania (projekt_id, czlonek_id, typ, tresc, kolejnosc)
     values ($1, $2, $3, $4, $5)
     returning id`,
    [projektId, p.czlonekId, p.typ, p.tresc, p.kolejnosc],
  );
  if (!wiersz) throw new Error("zapiszPytanie: insert nie zwrócił id");
  return { ok: true, id: wiersz.id };
}

export async function usunPytanie(db: Db, id: string, now: Date): Promise<{ ok: boolean }> {
  const [wiersz] = await db.query<{ projekt_id: string }>("select projekt_id from sm_pytania where id = $1", [id]);
  if (!wiersz) return { ok: false };

  if (await oknoProjektuOtwarte(db, wiersz.projekt_id, now)) {
    return { ok: false };
  }

  await db.query("delete from sm_pytania where id = $1", [id]);
  return { ok: true };
}
