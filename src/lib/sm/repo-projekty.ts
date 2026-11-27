// Repozytorium projektów systemu motywacyjnego: projekty, skład (osoby w okresach)
// i pytania projektowca. Serwerowe wyłącznie - patrz uwaga w db.ts.
import "server-only";
import type { Db } from "./db";
import { biezaceOkno, miesiaceProjektu } from "./kalendarz";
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

export async function dodajCzlonka(db: Db, projektId: string, c: Omit<CzlonekOkres, "id">): Promise<string> {
  const [wiersz] = await db.query<{ id: string }>(
    `insert into sm_czlonkowie (projekt_id, email, imie_nazwisko, funkcja, pion, od_miesiaca, do_miesiaca)
     values ($1, $2, $3, $4, $5, $6, $7)
     returning id`,
    [projektId, c.email, c.imieNazwisko, c.funkcja, c.pion, c.odMiesiaca, c.doMiesiaca],
  );
  if (!wiersz) throw new Error("dodajCzlonka: insert nie zwrócił id");
  return wiersz.id;
}

export async function zakonczOkres(db: Db, czlonekId: string, doMiesiaca: Miesiac): Promise<void> {
  await db.query("update sm_czlonkowie set do_miesiaca = $2 where id = $1", [czlonekId, doMiesiaca]);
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

  const { miesiac, otwarte } = biezaceOkno(now);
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
