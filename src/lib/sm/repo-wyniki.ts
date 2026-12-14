// Repozytorium wyników systemu motywacyjnego: liczenie i zamrażanie wyników
// miesiąca (sm_wyniki) z formularzy w bazie, historia przeliczeń
// (sm_przeliczenia, kto/kiedy), tabela mnożników (sm_mnozniki) i dwa widoki
// wyników - pełny (projektowiec/superadmin) i dla KG (bez własnego wiersza,
// bez nazwisk oceniających). Serwerowe wyłącznie - patrz uwaga w db.ts.
import "server-only";
import type { Db } from "./db";
import { projekt, skladProjektu } from "./repo-projekty";
import {
  aktywniWMiesiacu,
  kogoOcenia,
  policzWyniki,
  widziWyniki,
  type Czlonek,
  type CzlonekOkres,
  type FormularzOcen,
  type Miesiac,
  type Mnoznik,
  type Wynik,
} from "./zasady";

export interface WierszWyniku {
  czlonek: Czlonek;
  wynik: Wynik;
  oceny: { od: Czlonek | null; ocena: number; uzasadnienie: string; zastepcza: boolean }[];
  odpowiedzi: { pytanie: string; odpowiedz: string; od: Czlonek | null }[];
}

export interface WynikiProjektu {
  wiersze: WierszWyniku[];
  komentarze: { od: Czlonek | null; tekst: string }[];
  sondaz: { pytanie: string; odpowiedz: string; od: Czlonek | null }[];
}

// Porządek wyświetlania wierszy/oceniających: KG, Wice, CZ, Team (zewnętrzny
// nigdy nie ma własnego wiersza wyników, ale może być oceniającym - patrz
// sortujCzlonkow przy liście "docelowiRaterzy").
const PORZADEK_FUNKCJI: Record<string, number> = { kg: 0, wice: 1, cz: 2, team: 3, zewnetrzny: 4 };

function porzadekFunkcji(funkcja: string): number {
  return PORZADEK_FUNKCJI[funkcja] ?? 99;
}

function sortujCzlonkow<T extends { funkcja: string; imieNazwisko: string }>(lista: T[]): T[] {
  return [...lista].sort((a, b) => {
    const roznica = porzadekFunkcji(a.funkcja) - porzadekFunkcji(b.funkcja);
    if (roznica !== 0) return roznica;
    return a.imieNazwisko.localeCompare(b.imieNazwisko, "pl");
  });
}

function sortujWiersze(wiersze: WierszWyniku[]): WierszWyniku[] {
  return [...wiersze].sort((a, b) => {
    const roznica = porzadekFunkcji(a.czlonek.funkcja) - porzadekFunkcji(b.czlonek.funkcja);
    if (roznica !== 0) return roznica;
    return a.czlonek.imieNazwisko.localeCompare(b.czlonek.imieNazwisko, "pl");
  });
}

function naData(v: unknown): Date {
  return v instanceof Date ? v : new Date(v as string);
}

// Sortowanie widoku KG: `od` jest już `null`, ale KG zna skład projektu i
// stałą zasadę kto-kogo-ocenia, więc sama KOLEJNOŚĆ wierszy (dotąd: po roli
// rater'a, patrz sortujCzlonkow) wystarczyłaby, żeby odgadnąć, która ocena
// jest od kogo. Dlatego widok KG sortujemy po treści, nie po roli/nazwisku
// oceniającego.
// Sort musi być porządkiem CAŁKOWITYM po wszystkich widocznych polach, nie
// tylko po części z nich - inaczej remis w komparatorze (np. ta sama ocena i
// to samo uzasadnienie, ale jedna zastępcza, druga nie) wraca do kolejności
// sprzed sortowania (Array.sort w JS jest stabilny), czyli do kolejności
// rater'ów - a to właśnie ta kolejność miała zniknąć. Dopiero wpisy
// IDENTYCZNE na każdym widocznym polu mogą zostać w dowolnej względnej
// kolejności (zamiana dwóch takich samych niczego nie zdradza).
function sortujOcenyAnonimowo(
  oceny: WierszWyniku["oceny"],
): WierszWyniku["oceny"] {
  return [...oceny].sort((a, b) => {
    if (a.ocena !== b.ocena) return b.ocena - a.ocena;
    const uzasadnienie = a.uzasadnienie.localeCompare(b.uzasadnienie, "pl");
    if (uzasadnienie !== 0) return uzasadnienie;
    return Number(a.zastepcza) - Number(b.zastepcza);
  });
}

function sortujOdpowiedziAnonimowo(
  lista: WierszWyniku["odpowiedzi"],
): WierszWyniku["odpowiedzi"] {
  return [...lista].sort((a, b) => {
    const roznica = a.pytanie.localeCompare(b.pytanie, "pl");
    if (roznica !== 0) return roznica;
    return a.odpowiedz.localeCompare(b.odpowiedz, "pl");
  });
}

function sortujKomentarzeAnonimowo(
  lista: WynikiProjektu["komentarze"],
): WynikiProjektu["komentarze"] {
  return [...lista].sort((a, b) => a.tekst.localeCompare(b.tekst, "pl"));
}

function sortujSondazAnonimowo(
  lista: WynikiProjektu["sondaz"],
): WynikiProjektu["sondaz"] {
  return [...lista].sort((a, b) => {
    const roznica = a.pytanie.localeCompare(b.pytanie, "pl");
    if (roznica !== 0) return roznica;
    return a.odpowiedz.localeCompare(b.odpowiedz, "pl");
  });
}

// ---------------------------------------------------------------------------
// policzIZapisz
// ---------------------------------------------------------------------------

/**
 * Liczy wyniki za miesiąc `m` z formularzy zapisanych w bazie (według
 * aktualnego składu projektu i aktualnej tabeli mnożników), zamienia
 * poprzednie wiersze `sm_wyniki` dla (projekt, miesiąc) na nowe i dopisuje
 * wpis do historii przeliczeń (`sm_przeliczenia`: kto, kiedy = now()).
 * Wszystko w jednej transakcji. Oceniający z zewnątrz nie ma wyniku (jego
 * wiersz pomijamy po `funkcja`, nie po `mnoznik === null` - mnożnik bywa
 * `null` też dla realnych członków, np. grupa bez mnożnika finałowego).
 */
export async function policzIZapisz(db: Db, projektId: string, m: Miesiac, kto: string): Promise<void> {
  const p = await projekt(db, projektId);
  if (!p) throw new Error(`policzIZapisz: nie ma projektu ${projektId}`);

  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, m);

  const dane = await wczytajMiesiac(db, projektId, m);
  const formularze = formularzOcenZDanych(dane);
  const tabela = await mnozniki(db);

  const wyniki = policzWyniki({
    wszyscy: aktywni,
    formularze,
    tabela,
    skala: p.skala,
    finalowy: m === p.finalMiesiac,
    polowa: p.startWPolowie && m === p.startMiesiac,
  });

  // Oceniający z zewnątrz nie ma wyniku - tylko jego wiersz pomijamy przy
  // zapisie. UWAGA: nie filtrujemy po `mnoznik !== null` - mnożnik bywa
  // `null` też dla realnych członków (np. grupa "zarząd" bez mnożnika
  // finałowego w sm_mnozniki), a taki wiersz ma zostać zapisany (z
  // mnoznik=null, wynik=null), nie zniknąć jak oceniający z zewnątrz.
  const aktywniPoId = new Map(aktywni.map((a) => [a.id, a]));
  const doZapisu = wyniki.filter((w) => {
    const czlonek = aktywniPoId.get(w.czlonekId);
    // policzWyniki liczy wyniki tylko dla `wszyscy` (czyli `aktywni`) - każdy
    // wiersz z policzWyniki MUSI mieć odpowiednik w aktywniPoId. Brak go tu
    // byłby złamaniem tego niezmiennika (błąd w policzWyniki albo w tym, co
    // mu podaliśmy jako `wszyscy`) - lepiej wywalić się głośno, niż po cichu
    // zdecydować (np. zapisać albo pominąć) za kogoś, kogo nie rozpoznajemy.
    if (!czlonek) throw new Error(`policzIZapisz: wynik dla nieznanego członka ${w.czlonekId}`);
    return czlonek.funkcja !== "zewnetrzny";
  });

  await db.transaction(async (tx) => {
    await tx.query("delete from sm_wyniki where projekt_id = $1 and miesiac = $2", [projektId, m]);

    for (const w of doZapisu) {
      await tx.query(
        `insert into sm_wyniki
           (projekt_id, miesiac, czlonek_id, srednia, punkty_dodatkowe, mnoznik, polowa, wynik, ukarany, liczba_ocen, policzono)
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, now())`,
        [projektId, m, w.czlonekId, w.srednia, w.punktyDodatkowe, w.mnoznik, w.polowa, w.wynik, w.ukarany, w.liczbaOcen],
      );
    }

    await tx.query("insert into sm_przeliczenia (projekt_id, miesiac, kto, kiedy) values ($1, $2, $3, now())", [
      projektId,
      m,
      kto,
    ]);
  });
}

// ---------------------------------------------------------------------------
// Wczytanie formularzy miesiąca (współdzielone przez policzIZapisz i widoki)
// ---------------------------------------------------------------------------

interface DaneMiesiaca {
  formularze: { id: string; oceniajacyId: string; wyroznienieId: string | null; komentarz: string }[];
  oceny: { oceniajacyId: string; ocenianyId: string; ocena: number; uzasadnienie: string }[];
  odpowiedzi: { oceniajacyId: string; ocenianyId: string | null; pytanie: string; odpowiedz: string }[];
}

async function wczytajMiesiac(db: Db, projektId: string, m: Miesiac): Promise<DaneMiesiaca> {
  const formularze = await db.query<{
    id: string;
    oceniajacy_id: string;
    wyroznienie_id: string | null;
    komentarz: string | null;
  }>("select id, oceniajacy_id, wyroznienie_id, komentarz from sm_formularze where projekt_id = $1 and miesiac = $2", [
    projektId,
    m,
  ]);

  const oceny = await db.query<{
    oceniany_id: string;
    ocena: number;
    uzasadnienie: string | null;
    oceniajacy_id: string;
  }>(
    `select o.oceniany_id, o.ocena, o.uzasadnienie, f.oceniajacy_id
     from sm_oceny o
     join sm_formularze f on f.id = o.formularz_id
     where f.projekt_id = $1 and f.miesiac = $2`,
    [projektId, m],
  );

  const odpowiedzi = await db.query<{
    tresc_pytania: string;
    odpowiedz: string | null;
    oceniany_id: string | null;
    oceniajacy_id: string;
  }>(
    `select od.tresc_pytania, od.odpowiedz, od.oceniany_id, f.oceniajacy_id
     from sm_odpowiedzi od
     join sm_formularze f on f.id = od.formularz_id
     where f.projekt_id = $1 and f.miesiac = $2`,
    [projektId, m],
  );

  return {
    formularze: formularze.map((f) => ({
      id: f.id,
      oceniajacyId: f.oceniajacy_id,
      wyroznienieId: f.wyroznienie_id,
      komentarz: f.komentarz ?? "",
    })),
    oceny: oceny.map((o) => ({
      oceniajacyId: o.oceniajacy_id,
      ocenianyId: o.oceniany_id,
      ocena: Number(o.ocena),
      uzasadnienie: o.uzasadnienie ?? "",
    })),
    odpowiedzi: odpowiedzi.map((o) => ({
      oceniajacyId: o.oceniajacy_id,
      ocenianyId: o.oceniany_id,
      pytanie: o.tresc_pytania,
      odpowiedz: o.odpowiedz ?? "",
    })),
  };
}

function formularzOcenZDanych(dane: DaneMiesiaca): FormularzOcen[] {
  return dane.formularze.map((f) => {
    const oceny: Record<string, number> = {};
    for (const o of dane.oceny) {
      if (o.oceniajacyId === f.oceniajacyId) oceny[o.ocenianyId] = o.ocena;
    }
    return { oceniajacyId: f.oceniajacyId, oceny, wyroznienieId: f.wyroznienieId };
  });
}

// ---------------------------------------------------------------------------
// Widoki wyników
// ---------------------------------------------------------------------------

interface WierszWynikuDb {
  czlonek_id: string;
  srednia: number | string | null;
  punkty_dodatkowe: number | string;
  mnoznik: number | string | null;
  polowa: boolean;
  wynik: number | string | null;
  ukarany: boolean;
  liczba_ocen: number | string;
}

function liczbaLubNull(v: number | string | null): number | null {
  return v === null ? null : Number(v);
}

function wynikZWiersza(w: WierszWynikuDb): Wynik {
  return {
    czlonekId: w.czlonek_id,
    srednia: liczbaLubNull(w.srednia),
    punktyDodatkowe: Number(w.punkty_dodatkowe),
    mnoznik: liczbaLubNull(w.mnoznik),
    polowa: w.polowa,
    wynik: liczbaLubNull(w.wynik),
    ukarany: w.ukarany,
    liczbaOcen: Number(w.liczba_ocen),
  };
}

function czlonekZOkresu(o: CzlonekOkres): Czlonek {
  return { id: o.id, email: o.email, imieNazwisko: o.imieNazwisko, funkcja: o.funkcja, pion: o.pion };
}

function budujWierszWyniku(
  w: WierszWynikuDb,
  aktywni: Czlonek[],
  czlonekMap: Map<string, Czlonek>,
  dane: DaneMiesiaca,
  przeslaliId: Set<string>,
): WierszWyniku {
  const czlonek = czlonekMap.get(w.czlonek_id);
  if (!czlonek) throw new Error(`wynikiPelne: nie znaleziono członka ${w.czlonek_id}`);

  // Kto miał ocenić tę osobę w tym miesiącu, wg aktualnej macierzy kogoOcenia
  // (ta sama reguła, która liczyła wynik) - niezależnie, czy oddał formularz.
  const docelowiRaterzy = sortujCzlonkow(aktywni.filter((a) => kogoOcenia(a, aktywni).some((d) => d.id === czlonek.id)));

  const oceny = docelowiRaterzy.flatMap((rater) => {
    const od = czlonekMap.get(rater.id) ?? null;
    if (przeslaliId.has(rater.id)) {
      const wiersz = dane.oceny.find((o) => o.oceniajacyId === rater.id && o.ocenianyId === czlonek.id);
      // Rater oddał formularz, ale nie ma w nim oceny tej osoby - typowo gdy
      // osobę dopisano do składu PO złożeniu formularza przez rater'a (stary
      // formularz miał inną, krótszą listę). policzWyniki (zasady.ts) taką
      // ocenę po prostu nie liczy do średniej - tu też jej nie wymyślamy
      // (żadna "5", żadne zastepcza) - wiersza po prostu nie pokazujemy.
      if (!wiersz) return [];
      return [{ od, ocena: wiersz.ocena, uzasadnienie: wiersz.uzasadnienie, zastepcza: false }];
    }
    // Kara za brak oceny: ta osoba dostaje od rater'a zastępczą ocenę 5.
    return [{ od, ocena: 5, uzasadnienie: "", zastepcza: true }];
  });

  const odpowiedzi = dane.odpowiedzi
    .filter((o) => o.ocenianyId === czlonek.id)
    .map((o) => ({ pytanie: o.pytanie, odpowiedz: o.odpowiedz, od: czlonekMap.get(o.oceniajacyId) ?? null }));

  return { czlonek, wynik: wynikZWiersza(w), oceny, odpowiedzi };
}

/**
 * Pełny widok wyników miesiąca (projektowiec, superadmin): wiersze w
 * porządku KG, Wice, CZ, Team (alfabetycznie w grupie) z ocenami (łącznie z
 * zastępczymi 5 za brak formularza, `zastepcza: true`), odpowiedziami
 * sondażowymi o danej osobie, komentarzami i sondażem ogólnym, oraz historią
 * przeliczeń (najnowsze pierwsze). `null`, jeśli miesiąc nie został policzony.
 */
export async function wynikiPelne(
  db: Db,
  projektId: string,
  m: Miesiac,
): Promise<(WynikiProjektu & { przeliczenia: { kto: string; kiedy: Date }[] }) | null> {
  const wierszeWynikow = await db.query<WierszWynikuDb>(
    `select czlonek_id, srednia, punkty_dodatkowe, mnoznik, polowa, wynik, ukarany, liczba_ocen
     from sm_wyniki where projekt_id = $1 and miesiac = $2`,
    [projektId, m],
  );
  if (wierszeWynikow.length === 0) return null;

  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, m);
  const czlonekMap = new Map(okresy.map((o) => [o.id, czlonekZOkresu(o)]));

  const dane = await wczytajMiesiac(db, projektId, m);
  const przeslaliId = new Set(dane.formularze.map((f) => f.oceniajacyId));

  const wiersze = sortujWiersze(
    wierszeWynikow.map((w) => budujWierszWyniku(w, aktywni, czlonekMap, dane, przeslaliId)),
  );

  const komentarze = dane.formularze
    .filter((f) => f.komentarz.trim().length > 0)
    .map((f) => ({ od: czlonekMap.get(f.oceniajacyId) ?? null, tekst: f.komentarz }));

  const sondaz = dane.odpowiedzi
    .filter((o) => o.ocenianyId === null)
    .map((o) => ({ pytanie: o.pytanie, odpowiedz: o.odpowiedz, od: czlonekMap.get(o.oceniajacyId) ?? null }));

  const wierszePrzeliczen = await db.query<{ kto: string; kiedy: unknown }>(
    "select kto, kiedy from sm_przeliczenia where projekt_id = $1 and miesiac = $2 order by kiedy desc",
    [projektId, m],
  );
  const przeliczenia = wierszePrzeliczen.map((p) => ({ kto: p.kto, kiedy: naData(p.kiedy) }));

  return { wiersze, komentarze, sondaz, przeliczenia };
}

/**
 * Widok wyników miesiąca dla koordynatora projektu (KG albo Wicekoordynator,
 * `widziWyniki`): bez własnego wiersza (swoich ocen, uzasadnień i odpowiedzi
 * o sobie koordynator nie widzi - usuwają się razem z jego
 * wierszem), i bez możliwości rozpoznania oceniającego - każde `od` jest
 * `null`, a listy (oceny/odpowiedzi/komentarze/sondaż) są sortowane po
 * TREŚCI, nie po roli/nazwisku oceniającego (inaczej sama kolejność, przy
 * znanej z góry zasadzie kto-kogo-ocenia, zdradzałaby autora oceny).
 * Autoryzacja (czy wywołujący naprawdę jest tym KG) nie jest tu sprawdzana -
 * to robi wywołujący (Task 6); tu tylko kształtujemy dane dla podanego e-maila.
 * `null`, jeśli miesiąc nie został policzony albo podany e-mail nie jest KG
 * aktywnym w projekcie w tym miesiącu.
 */
export async function wynikiDlaKoordynatora(db: Db, projektId: string, m: Miesiac, email: string): Promise<WynikiProjektu | null> {
  const pelne = await wynikiPelne(db, projektId, m);
  if (!pelne) return null;

  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, m);
  const szukanyEmail = email.trim().toLowerCase();
  const koordynator = aktywni.find((c) => widziWyniki(c.funkcja) && c.email.toLowerCase() === szukanyEmail);
  if (!koordynator) return null;

  // Filtr po e-mailu (nie po id wiersza KG) - przy nakładających się
  // okresach (np. przerwa i powrót) ta sama osoba mogłaby mieć więcej niż
  // jeden wiersz sm_czlonkowie; samo id bieżącego okresu nie wystarczy, żeby
  // schować WSZYSTKIE jej wiersze.
  const wiersze = pelne.wiersze
    .filter((w) => w.czlonek.email.toLowerCase() !== szukanyEmail)
    .map((w) => ({
      ...w,
      oceny: sortujOcenyAnonimowo(w.oceny.map((o) => ({ ...o, od: null }))),
      odpowiedzi: sortujOdpowiedziAnonimowo(w.odpowiedzi.map((o) => ({ ...o, od: null }))),
    }));

  const komentarze = sortujKomentarzeAnonimowo(pelne.komentarze.map((k) => ({ ...k, od: null })));
  const sondaz = sortujSondazAnonimowo(pelne.sondaz.map((s) => ({ ...s, od: null })));

  return { wiersze, komentarze, sondaz };
}

/** Miesiące projektu, za które są zapisane wyniki - od najstarszego. */
export async function miesiaceZWynikami(db: Db, projektId: string): Promise<Miesiac[]> {
  const wiersze = await db.query<{ miesiac: Miesiac }>(
    "select distinct miesiac from sm_wyniki where projekt_id = $1 order by miesiac",
    [projektId],
  );
  return wiersze.map((w) => w.miesiac);
}

// ---------------------------------------------------------------------------
// Tabela mnożników
// ---------------------------------------------------------------------------

export async function mnozniki(db: Db): Promise<Mnoznik[]> {
  const wiersze = await db.query<{ skala: string; grupa: string; zwykly: number | string; finalowy: number | string | null }>(
    "select skala, grupa, zwykly, finalowy from sm_mnozniki",
  );
  return wiersze.map((w) => ({
    skala: w.skala as Mnoznik["skala"],
    grupa: w.grupa as Mnoznik["grupa"],
    zwykly: Number(w.zwykly),
    finalowy: w.finalowy === null ? null : Number(w.finalowy),
  }));
}

/** Upsert wiersza mnożnika po (skala, grupa). Zwykły musi być > 0; finałowy - null (grupa bez mnożnika finałowego) albo > 0. */
export async function zapiszMnoznik(db: Db, m: Mnoznik): Promise<void> {
  if (!(m.zwykly > 0)) {
    throw new Error("Mnożnik zwykły musi być liczbą większą od zera.");
  }
  if (m.finalowy !== null && !(m.finalowy > 0)) {
    throw new Error("Mnożnik finałowy musi być liczbą większą od zera albo brakiem (null) dla tej grupy.");
  }

  await db.query(
    `insert into sm_mnozniki (skala, grupa, zwykly, finalowy)
     values ($1, $2, $3, $4)
     on conflict (skala, grupa) do update set zwykly = excluded.zwykly, finalowy = excluded.finalowy`,
    [m.skala, m.grupa, m.zwykly, m.finalowy],
  );
}
