// Repozytorium formularzy ocen systemu motywacyjnego: co widzi i wysyła
// oceniający. To jest jądro bezpieczeństwa - serwer musi odrzucić wszystko,
// czego dana osoba nie powinna móc zgłosić (patrz „Anty-cele” w specyfikacji).
import "server-only";
import { miesiaceProjektu } from "./kalendarz";
import { oknoProjektu, type OknoProjektu } from "./okno-projektu";
import type { Pytanie } from "./repo-projekty";
import { listaProjektow, pytania, projekt, skladProjektu, type Projekt } from "./repo-projekty";
import type { Db } from "./db";
import { aktywniWMiesiacu, kogoOcenia, type Czlonek, type Miesiac } from "./zasady";

// Limit długości pól tekstowych formularza (uzasadnienie, komentarz, odpowiedź
// sondażowa) - odrzucamy zamiast obcinać, żeby nie zgubić po drodze fragmentu
// tego, co ktoś napisał bez ostrzeżenia.
const LIMIT_TEKSTU = 2000;

// Odpowiedź na pytanie typu "skala" to liczba całkowita 0-10 zapisana jako
// tekst (kolumna odpowiedz jest text - wspólna dla obu typów pytań).
const ODPOWIEDZ_SKALA_RE = /^(0|[1-9]|10)$/;

function naData(v: unknown): Date | null {
  if (v === null || v === undefined) return null;
  return v instanceof Date ? v : new Date(v as string);
}

function znajdzAktywnegoPoEmailu(aktywni: Czlonek[], email: string): Czlonek | null {
  const szukany = email.trim().toLowerCase();
  return aktywni.find((c) => c.email.toLowerCase() === szukany) ?? null;
}

/**
 * Projekty, w których `email` ocenia w bieżącym oknie projektu - prawdziwym
 * (kalendarz) albo rundy testowej, więc każdy projekt ma własne `okno`.
 */
export async function projektyDoOceny(
  db: Db,
  email: string,
  now: Date,
): Promise<{ projekt: Projekt; ja: Czlonek; oddano: boolean; okno: OknoProjektu }[]> {
  const projekty = await listaProjektow(db);
  const wynik: { projekt: Projekt; ja: Czlonek; oddano: boolean; okno: OknoProjektu }[] = [];

  for (const p of projekty) {
    const okno = await oknoProjektu(db, p.id, now);
    const m = okno.miesiac;
    if (!miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(m)) continue;

    const okresy = await skladProjektu(db, p.id);
    const aktywni = aktywniWMiesiacu(okresy, m);
    const ja = znajdzAktywnegoPoEmailu(aktywni, email);
    if (!ja) continue;

    const wiersze = await db.query<{ wyslano_o: unknown }>(
      "select wyslano_o from sm_formularze where projekt_id = $1 and miesiac = $2 and oceniajacy_id = $3",
      [p.id, m, ja.id],
    );
    const oddano = naData(wiersze[0]?.wyslano_o) !== null;

    wynik.push({ projekt: p, ja, oddano, okno });
  }

  return wynik;
}

export interface FormularzWidok {
  projekt: Projekt;
  miesiac: Miesiac;
  ja: Czlonek;
  oceniani: Czlonek[];
  pytaniaOsob: Pytanie[];
  pytaniaKoncowe: Pytanie[];
  zapisane: {
    oceny: Record<string, { ocena: number; uzasadnienie: string }>;
    wyroznienieId: string | null;
    wyroznienieUzasadnienie: string;
    komentarz: string;
    odpowiedzi: Record<string, string>;
  } | null;
  otwarte: boolean;
  testowa: boolean;
  /** `null` w rundzie testowej - trwa, aż projektowiec ją zamknie. */
  zamkniecie: Date | null;
}

export async function formularzDla(db: Db, projektId: string, email: string, now: Date): Promise<FormularzWidok | null> {
  const p = await projekt(db, projektId);
  if (!p) return null;

  const { miesiac, otwarte, testowa, zamkniecie } = await oknoProjektu(db, projektId, now);
  if (!miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(miesiac)) return null;

  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, miesiac);
  const ja = znajdzAktywnegoPoEmailu(aktywni, email);
  if (!ja) return null;

  const oceniani = kogoOcenia(ja, aktywni);
  const ocenianiId = new Set(oceniani.map((o) => o.id));

  const wszystkiePytania = await pytania(db, projektId);
  const pytaniaOsob = wszystkiePytania.filter((pt) => pt.czlonekId !== null && ocenianiId.has(pt.czlonekId));
  const pytaniaKoncowe = wszystkiePytania.filter((pt) => pt.czlonekId === null);

  const [formularz] = await db.query<{ id: string; wyroznienie_id: string | null; wyroznienie_uzasadnienie: string | null; komentarz: string | null }>(
    "select id, wyroznienie_id, wyroznienie_uzasadnienie, komentarz from sm_formularze where projekt_id = $1 and miesiac = $2 and oceniajacy_id = $3",
    [projektId, miesiac, ja.id],
  );

  let zapisane: FormularzWidok["zapisane"] = null;
  if (formularz) {
    const wierszeOcen = await db.query<{ oceniany_id: string; ocena: number; uzasadnienie: string | null }>(
      "select oceniany_id, ocena, uzasadnienie from sm_oceny where formularz_id = $1",
      [formularz.id],
    );
    const oceny: Record<string, { ocena: number; uzasadnienie: string }> = {};
    for (const w of wierszeOcen) {
      oceny[w.oceniany_id] = { ocena: Number(w.ocena), uzasadnienie: w.uzasadnienie ?? "" };
    }

    const wierszeOdpowiedzi = await db.query<{ pytanie_id: string; odpowiedz: string | null }>(
      "select pytanie_id, odpowiedz from sm_odpowiedzi where formularz_id = $1",
      [formularz.id],
    );
    const odpowiedzi: Record<string, string> = {};
    for (const w of wierszeOdpowiedzi) {
      odpowiedzi[w.pytanie_id] = w.odpowiedz ?? "";
    }

    zapisane = {
      oceny,
      wyroznienieId: formularz.wyroznienie_id,
      wyroznienieUzasadnienie: formularz.wyroznienie_uzasadnienie ?? "",
      komentarz: formularz.komentarz ?? "",
      odpowiedzi,
    };
  }

  return {
    projekt: p,
    miesiac,
    ja,
    oceniani,
    pytaniaOsob,
    pytaniaKoncowe,
    zapisane,
    otwarte,
    testowa,
    zamkniecie,
  };
}

export interface ZgloszenieOcen {
  oceny: { ocenianyId: string; ocena: number; uzasadnienie: string }[];
  wyroznienieId: string | null;
  /** Dlaczego ta osoba dostaje wyróżnienie - obowiązkowe przy wyróżnieniu (akcja wyslijOceny). */
  wyroznienieUzasadnienie?: string;
  komentarz: string;
  odpowiedzi: { pytanieId: string; ocenianyId: string | null; odpowiedz: string }[];
}

// "juz_oddane" - formularz oddaje się raz, bez poprawiania (uwagi z 15.12.2026).
type BladZapisu = "zamkniete" | "nie_oceniasz" | "zla_lista" | "zla_ocena" | "juz_oddane";

export async function zapiszFormularz(
  db: Db,
  projektId: string,
  email: string,
  z: ZgloszenieOcen,
  now: Date,
): Promise<{ ok: true } | { ok: false; blad: BladZapisu }> {
  const { miesiac, otwarte } = await oknoProjektu(db, projektId, now);
  if (!otwarte) return { ok: false, blad: "zamkniete" };

  const p = await projekt(db, projektId);
  if (!p) return { ok: false, blad: "nie_oceniasz" };
  if (!miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(miesiac)) {
    return { ok: false, blad: "nie_oceniasz" };
  }

  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, miesiac);
  const ja = znajdzAktywnegoPoEmailu(aktywni, email);
  if (!ja) return { ok: false, blad: "nie_oceniasz" };

  const oceniani = kogoOcenia(ja, aktywni);
  const ocenianiId = new Set(oceniani.map((o) => o.id));

  // Lista ocen musi być dokładnie listą ocenianych - każdy raz, nikt spoza niej.
  if (z.oceny.length !== oceniani.length) return { ok: false, blad: "zla_lista" };

  const widziani = new Set<string>();
  for (const o of z.oceny) {
    if (!ocenianiId.has(o.ocenianyId) || widziani.has(o.ocenianyId)) {
      return { ok: false, blad: "zla_lista" };
    }
    widziani.add(o.ocenianyId);
  }
  if (widziani.size !== ocenianiId.size) return { ok: false, blad: "zla_lista" };

  for (const o of z.oceny) {
    if (!Number.isInteger(o.ocena) || o.ocena < 0 || o.ocena > 10) {
      return { ok: false, blad: "zla_ocena" };
    }
    if (o.uzasadnienie.length > LIMIT_TEKSTU) return { ok: false, blad: "zla_ocena" };
  }

  if (z.wyroznienieId !== null && !ocenianiId.has(z.wyroznienieId)) {
    return { ok: false, blad: "zla_lista" };
  }

  if (z.komentarz.length > LIMIT_TEKSTU) return { ok: false, blad: "zla_ocena" };
  const uzasadnienieWyroznienia = z.wyroznienieUzasadnienie ?? "";
  if (uzasadnienieWyroznienia.length > LIMIT_TEKSTU) return { ok: false, blad: "zla_ocena" };

  const pytaniaProjektu = await pytania(db, projektId);
  const pytaniaPoId = new Map(pytaniaProjektu.map((pt) => [pt.id, pt]));

  // Każde pytanie co najwyżej raz - bez tego dało się podmienić/zduplikować
  // odpowiedź na to samo pytanie w jednym zgłoszeniu.
  const widzianePytania = new Set<string>();

  for (const odp of z.odpowiedzi) {
    const pyt = pytaniaPoId.get(odp.pytanieId);
    if (!pyt) return { ok: false, blad: "zla_lista" };

    if (widzianePytania.has(odp.pytanieId)) return { ok: false, blad: "zla_lista" };
    widzianePytania.add(odp.pytanieId);

    // Pytanie do konkretnej osoby: ta osoba musi być kimś, kogo oceniający
    // faktycznie ocenia w tym miesiącu (inaczej dałoby się odpowiedzieć o
    // kimkolwiek - łącznie z osobami spoza listy albo o sobie samym, bo
    // samo porównanie pyt.czlonekId === odp.ocenianyId nie sprawdza tego
    // wcale, obie strony są kontrolowane przez wysyłającego).
    if (pyt.czlonekId !== null) {
      if (!ocenianiId.has(pyt.czlonekId) || pyt.czlonekId !== odp.ocenianyId) {
        return { ok: false, blad: "zla_lista" };
      }
    }

    if (pyt.typ === "skala") {
      if (!ODPOWIEDZ_SKALA_RE.test(odp.odpowiedz.trim())) return { ok: false, blad: "zla_ocena" };
    } else if (odp.odpowiedz.length > LIMIT_TEKSTU) {
      return { ok: false, blad: "zla_ocena" };
    }
  }

  // Formularz oddaje się raz: drugi zapis (także dwa kliknięcia naraz) nie
  // nadpisuje pierwszego - `on conflict do nothing` nie zwróci wiersza.
  const zapisano = await db.transaction(async (tx) => {
    const [formularz] = await tx.query<{ id: string }>(
      `insert into sm_formularze (projekt_id, miesiac, oceniajacy_id, wyroznienie_id, wyroznienie_uzasadnienie, komentarz, wyslano_o)
       values ($1, $2, $3, $4, $5, $6, $7)
       on conflict (projekt_id, miesiac, oceniajacy_id) do nothing
       returning id`,
      [projektId, miesiac, ja.id, z.wyroznienieId, z.wyroznienieId ? uzasadnienieWyroznienia.trim() : null, z.komentarz.trim(), now],
    );
    if (!formularz) return false;

    await tx.query("delete from sm_oceny where formularz_id = $1", [formularz.id]);
    for (const o of z.oceny) {
      await tx.query(
        "insert into sm_oceny (formularz_id, oceniany_id, ocena, uzasadnienie) values ($1, $2, $3, $4)",
        [formularz.id, o.ocenianyId, o.ocena, o.uzasadnienie.trim()],
      );
    }

    await tx.query("delete from sm_odpowiedzi where formularz_id = $1", [formularz.id]);
    for (const odp of z.odpowiedzi) {
      const pyt = pytaniaPoId.get(odp.pytanieId);
      await tx.query(
        `insert into sm_odpowiedzi (formularz_id, pytanie_id, tresc_pytania, odpowiedz, oceniany_id)
         values ($1, $2, $3, $4, $5)`,
        [formularz.id, odp.pytanieId, pyt?.tresc ?? "", odp.odpowiedz.trim(), odp.ocenianyId],
      );
    }
    return true;
  });

  return zapisano ? { ok: true } : { ok: false, blad: "juz_oddane" };
}

export async function statusOddania(
  db: Db,
  projektId: string,
  m: Miesiac,
): Promise<{ czlonek: Czlonek; oddano: boolean; wyslano: Date | null }[]> {
  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, m);

  const wiersze = await db.query<{ oceniajacy_id: string; wyslano_o: unknown }>(
    "select oceniajacy_id, wyslano_o from sm_formularze where projekt_id = $1 and miesiac = $2",
    [projektId, m],
  );
  const wyslaneMap = new Map(wiersze.map((w) => [w.oceniajacy_id, naData(w.wyslano_o)]));

  return aktywni.map((czlonek) => {
    const wyslano = wyslaneMap.get(czlonek.id) ?? null;
    return { czlonek, oddano: wyslano !== null, wyslano };
  });
}
