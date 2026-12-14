// Codzienne zadanie systemu motywacyjnego (Vercel Cron, /api/cron/sm):
// 1-3. dnia mail na otwarcie okna, 4-5. dnia przypomnienie, od 6. dnia
// liczenie i zamrożenie wyników + mail do projektowca i KG. Kilka dni na
// każdą akcję (akcjeCrona w kalendarz.ts) - pominięte albo przerwane
// uruchomienie nadrabia następny dzień. Serwerowe wyłącznie.
//
// IDEMPOTENCJA (claim-then-act): przed wysyłką/liczeniem zajmujemy slot
// w `sm_wysylki` (unikalne projekt + miesiąc + rodzaj) przez
// `insert ... on conflict do nothing returning`. Kto nie dostał wiersza z
// powrotem, ten nie robi nic - dwa uruchomienia jednego dnia (albo dwa naraz)
// nie wyślą maili podwójnie.
//
// JEDNA WYSYŁKA NA AKCJĘ: najpierw zajmujemy sloty wszystkich projektów i
// zbieramy ich maile, potem wysyłamy je razem - jedno żądanie do Apps Script
// na paczkę (PACZKA_CRONA maili, całe projekty w jednej paczce, jeśli się
// mieszczą). Nieudana paczka zwalnia sloty projektów, których maile w niej
// były - kolejne uruchomienie (następny dzień okna) wyśle je jeszcze raz.
// Projekt większy niż paczka idzie w kilku paczkach; jeśli padnie tylko
// część z nich, slot i tak jest zwalniany i część osób dostanie mail dwa razy
// - to lepsze niż mail, który nie przyjdzie wcale.
//
// LIMIT CZASU: funkcja crona ma maxDuration (route.ts). Wywołujący podaje
// `koniec` (ms, jak Date.now()); nowego slotu nie zajmujemy, gdy zostało
// mniej niż ZAPAS_MS, a nowej paczki nie zaczynamy, gdy po odjęciu zapasu
// zostaje mniej niż MIN_PACZKA_MS. Limit żądania paczki skracamy do tego, co
// zostało (minus zapas), żeby przerwane żądanie zdążyło zwolnić sloty, zanim
// platforma zabije funkcję. Uwaga: przerwane żądanie nie przerywa skryptu
// Google - część maili mogła wyjść, a po zwolnieniu slotu wyjdzie jeszcze raz.
//
// BEZ POCZTY (mailer = null): wyniki liczą się normalnie i ich slot jest
// zajmowany (maila z wynikami potem już nie będzie - liczenie jest ważniejsze
// niż powiadomienie). Slotów otwarcia i przypomnienia NIE zajmujemy - jeśli
// pocztę włączy się w trakcie okna, kolejne uruchomienie jeszcze wyśle maile.
//
// WYNIKI: slot zostaje zajęty także wtedy, gdy mail z wynikami nie wyjdzie -
// wyniki są już zamrożone, a ponowienie oznaczałoby przeliczenie od nowa;
// mail przepada (link w panelu i tak jest), błąd idzie do logów. Błąd przy
// samym liczeniu zwalnia slot - kolejny dzień spróbuje znowu.
//
// Błąd bazy w jednym projekcie (zajmowanie slotu, adresaci, liczenie) idzie
// do logów i nie zatrzymuje pozostałych projektów.
import "server-only";
import type { Db } from "./db";
import { akcjeCrona, biezaceOkno, miesiaceProjektu, wynikiDostepne, type AkcjaCrona } from "./kalendarz";
import { imieZ, LIMIT_CZASU_MS, mailOtwarcie, mailPrzypomnienie, mailWyniki, type Mail, type Mailer } from "./powiadomienia";
import { statusOddania } from "./repo-oceny";
import { listaProjektow, skladProjektu, type Projekt } from "./repo-projekty";
import { policzIZapisz } from "./repo-wyniki";
import { wyczyscRundyPrzedOknem } from "./runda-testowa";
import { aktywniWMiesiacu, kogoOcenia, widziWyniki, type Czlonek, type Funkcja, type Miesiac } from "./zasady";

/** Kto podpisuje przeliczenia zrobione przez cron w historii (`sm_przeliczenia.kto`). */
export const KTO_CRON = "cron";

/** Maili w jednym żądaniu crona - przy ~1 s na mail mieści się w LIMIT_CZASU_MS (skrypt przyjmie do 300). */
export const PACZKA_CRONA = 100;

/** Zapas czasu przed końcem funkcji na zwolnienie slotów i odpowiedź. */
const ZAPAS_MS = 30_000;
/** Najkrótszy sensowny limit żądania paczki - krótszego nie zaczynamy. */
const MIN_PACZKA_MS = 30_000;

export interface OpcjeCrona {
  /** Chwila (ms, skala `zegar`), po której funkcja zostanie zatrzymana; domyślnie bez limitu. */
  koniec?: number;
  /** Bieżąca chwila w ms; domyślnie Date.now (w testach - zegar udawany). */
  zegar?: () => number;
  /** Maks. maili w paczce; domyślnie PACZKA_CRONA. */
  rozmiarPaczki?: number;
}

interface Czas {
  /** Czy wolno jeszcze zajmować sloty i robić pracę w bazie. */
  wystarczy(): boolean;
  /** Limit żądania dla następnej paczki albo null, gdy na paczkę już nie ma czasu. */
  naPaczke(): number | null;
}

function czasRunu(o: OpcjeCrona): Czas {
  const zegar = o.zegar ?? Date.now;
  const koniec = o.koniec ?? Number.POSITIVE_INFINITY;
  return {
    wystarczy: () => koniec - zegar() >= ZAPAS_MS,
    naPaczke: () => {
      const dostepne = koniec - zegar() - ZAPAS_MS;
      return dostepne >= MIN_PACZKA_MS ? Math.min(LIMIT_CZASU_MS, dostepne) : null;
    },
  };
}

function opisBledu(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

// ---------------------------------------------------------------------------
// Adresaci
// ---------------------------------------------------------------------------

export interface Adresat {
  email: string;
  /** Oceniający z zewnątrz - nie ma własnego wyniku (inna treść zdania o karze). */
  zewnetrzny: boolean;
  /** Imię do powitania w mailu. */
  imie: string;
  /** Kogo ocenia w tym miesiącu - opisy do listy w mailu. */
  doOceny: string[];
}

/** Nazwy funkcji jak w panelu (messages `sm.funkcje`) - maile idą tylko po polsku. */
const FUNKCJA_OPIS: Record<Funkcja, string> = {
  kg: "Koordynator",
  wice: "Wicekoordynator",
  cz: "Członek Zarządu",
  team: "Członek Teamu",
  zewnetrzny: "Oceniający z zewnątrz",
};

/** „Jan Nowak, Członek Zarządu, Finanse”. */
function opisOsoby(c: Czlonek): string {
  return [c.imieNazwisko, FUNKCJA_OPIS[c.funkcja], c.pion].filter(Boolean).join(", ");
}

/** Pola personalizacji maila do oceniającego (cron, „Przypomnij teraz”). */
export function doMaila(a: Adresat): { do: string; zewnetrzny: boolean; imie: string; doOceny: string[] } {
  return { do: a.email, zewnetrzny: a.zewnetrzny, imie: a.imie, doOceny: a.doOceny };
}

/**
 * Oceniający w projekcie w miesiącu `m`: osoby aktywne, które mają kogo
 * oceniać według `kogoOcenia` (łącznie z oceniającym z zewnątrz), bez
 * powtórzeń adresu (bez względu na wielkość liter). `tylkoBezFormularza` -
 * pomija osoby, które formularz już oddały.
 */
async function oceniajacy(db: Db, projektId: string, m: Miesiac, tylkoBezFormularza: boolean): Promise<Adresat[]> {
  const status = await statusOddania(db, projektId, m);
  const aktywni = status.map((s) => s.czlonek);
  const widziane = new Set<string>();
  const wynik: Adresat[] = [];
  for (const s of status) {
    if (tylkoBezFormularza && s.oddano) continue;
    const docelowi = kogoOcenia(s.czlonek, aktywni);
    if (docelowi.length === 0) continue;
    const email = s.czlonek.email.trim();
    const klucz = email.toLowerCase();
    if (!klucz || widziane.has(klucz)) continue;
    widziane.add(klucz);
    wynik.push({
      email,
      zewnetrzny: s.czlonek.funkcja === "zewnetrzny",
      imie: imieZ(s.czlonek.imieNazwisko),
      doOceny: docelowi.map(opisOsoby),
    });
  }
  return wynik;
}

/** Wszyscy oceniający miesiąca - adresaci maila na otwarcie okna. */
export function adresyOtwarcia(db: Db, projektId: string, m: Miesiac): Promise<Adresat[]> {
  return oceniajacy(db, projektId, m, false);
}

/** Oceniający bez oddanego formularza - adresaci przypomnienia (cron i „Przypomnij teraz”). */
export function adresyPrzypomnienia(db: Db, projektId: string, m: Miesiac): Promise<Adresat[]> {
  return oceniajacy(db, projektId, m, true);
}

/** Mail z wynikami: projektowiec (autor projektu) i koordynatorzy (KG, Wice) aktywni w miesiącu; ten sam adres raz (wersja projektowca). */
export async function maileWynikow(db: Db, p: Projekt, m: Miesiac, testowa = false): Promise<Mail[]> {
  const [wiersz] = await db.query<{ utworzono_przez: string }>("select utworzono_przez from sm_projekty where id = $1", [p.id]);
  const kg = aktywniWMiesiacu(await skladProjektu(db, p.id), m).filter((c) => widziWyniki(c.funkcja));

  const maile: Mail[] = [];
  const widziane = new Set<string>();
  const dodaj = (adres: string | undefined, odbiorca: "projektowiec" | "kg", imie?: string) => {
    const czysty = adres?.trim() ?? "";
    const klucz = czysty.toLowerCase();
    if (!klucz || widziane.has(klucz)) return;
    widziane.add(klucz);
    maile.push(mailWyniki({ do: czysty, projekt: p.nazwa, projektId: p.id, miesiac: m, odbiorca, imie, testowa }));
  };
  dodaj(wiersz?.utworzono_przez, "projektowiec");
  for (const c of kg) dodaj(c.email, "kg", imieZ(c.imieNazwisko));
  return maile;
}

// ---------------------------------------------------------------------------
// Sloty
// ---------------------------------------------------------------------------

/** Zajmuje slot wysyłki; `null`, gdy już zajęty (ktoś to zrobił wcześniej). */
async function zajmijSlot(db: Db, projektId: string, m: Miesiac, rodzaj: AkcjaCrona): Promise<string | null> {
  const [wiersz] = await db.query<{ id: string }>(
    `insert into sm_wysylki (projekt_id, miesiac, rodzaj) values ($1, $2, $3)
     on conflict (projekt_id, miesiac, rodzaj) do nothing
     returning id`,
    [projektId, m, rodzaj],
  );
  return wiersz?.id ?? null;
}

/** Zwalnia slot; błąd tylko do logów (najgorzej - slot zostaje i wysyłka za ten miesiąc przepada). */
async function zwolnijSlot(db: Db, slot: string, projektId: string): Promise<void> {
  try {
    await db.query("delete from sm_wysylki where id = $1", [slot]);
  } catch (error) {
    console.error("[sm] Cron: nie udało się zwolnić slotu wysyłki", { projektId, error: opisBledu(error) });
  }
}

// ---------------------------------------------------------------------------
// Wysyłka w paczkach
// ---------------------------------------------------------------------------

interface Zlecenie {
  projektId: string;
  maile: Mail[];
}

interface Paczka {
  maile: Mail[];
  projekty: Set<string>;
}

/** Układa maile w paczki po `rozmiar`: całe projekty razem, póki się mieszczą; większy projekt - w kilku paczkach. */
function spakuj(zlecenia: Zlecenie[], rozmiar: number): Paczka[] {
  const paczki: Paczka[] = [];
  let biezaca: Paczka = { maile: [], projekty: new Set() };
  const zamknij = () => {
    if (biezaca.maile.length > 0) paczki.push(biezaca);
    biezaca = { maile: [], projekty: new Set() };
  };

  for (const z of zlecenia) {
    if (z.maile.length === 0) continue;
    if (z.maile.length > rozmiar) {
      zamknij();
      for (let i = 0; i < z.maile.length; i += rozmiar) {
        paczki.push({ maile: z.maile.slice(i, i + rozmiar), projekty: new Set([z.projektId]) });
      }
      continue;
    }
    if (biezaca.maile.length + z.maile.length > rozmiar) zamknij();
    biezaca.maile.push(...z.maile);
    biezaca.projekty.add(z.projektId);
  }
  zamknij();
  return paczki;
}

/**
 * Wysyła zlecenia w paczkach. Zwraca liczbę wysłanych maili i projekty,
 * których maile nie wyszły (paczka rzuciła albo zabrakło na nią czasu).
 * Błędy pojedynczych maili (np. adres spoza domeny) idą do logów - projekt
 * liczy się wtedy jako wysłany.
 */
async function wyslijZlecenia(
  mailer: Mailer,
  zlecenia: Zlecenie[],
  czas: Czas,
  rozmiar: number,
  opis: string,
): Promise<{ wyslane: number; nieudane: Set<string> }> {
  let wyslane = 0;
  const nieudane = new Set<string>();

  for (const paczka of spakuj(zlecenia, rozmiar)) {
    const limitCzasuMs = czas.naPaczke();
    if (limitCzasuMs === null) {
      for (const id of paczka.projekty) nieudane.add(id);
      continue;
    }
    try {
      const wynik = await mailer.wyslij(paczka.maile, { limitCzasuMs });
      wyslane += wynik.wyslane;
      if (wynik.bledy.length > 0) console.error(`[sm] Cron: część maili (${opis}) nie wyszła`, { bledy: wynik.bledy });
    } catch (error) {
      console.error(`[sm] Cron: paczka maili (${opis}) nie wyszła`, { projekty: [...paczka.projekty], error: opisBledu(error) });
      for (const id of paczka.projekty) nieudane.add(id);
    }
  }

  return { wyslane, nieudane };
}

// ---------------------------------------------------------------------------
// uruchomCron
// ---------------------------------------------------------------------------

/**
 * Jedno uruchomienie crona dla chwili `now`. Miesiąc = miesiąc bieżącego okna
 * (`biezaceOkno(now).miesiac`), projekty = te, które w nim trwają.
 * Zwraca liczbę wysłanych maili i liczbę projektów z policzonymi wynikami.
 */
export async function uruchomCron(
  db: Db,
  now: Date,
  mailer: Mailer | null,
  opcje: OpcjeCrona = {},
): Promise<{ wyslane: number; policzone: number }> {
  const wynik = { wyslane: 0, policzone: 0 };
  const akcje = akcjeCrona(now);
  if (akcje.length === 0) return wynik;

  const czas = czasRunu(opcje);
  if (!czas.wystarczy()) return wynik;

  const rozmiar = opcje.rozmiarPaczki ?? PACZKA_CRONA;
  const m = biezaceOkno(now).miesiac;

  // Zapomniane rundy testowe za miesiąc prawdziwego okna znikają przed nim -
  // inaczej testowe formularze i sloty zablokowałyby prawdziwe (runda-testowa.ts).
  try {
    const wyczyszczone = await wyczyscRundyPrzedOknem(db, m);
    if (wyczyszczone.length > 0) console.warn("[sm-cron] Usunięto rundy testowe przed prawdziwym oknem", { miesiac: m, projekty: wyczyszczone });
  } catch (error) {
    console.error("[sm-cron] Nie udało się usunąć rund testowych", { miesiac: m, error: opisBledu(error) });
  }
  const projekty = (await listaProjektow(db)).filter((p) => miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(m));

  for (const akcja of akcje) {
    if (akcja === "wyniki") {
      await wyniki(db, projekty, m, now, mailer, czas, rozmiar, wynik);
    } else {
      await mailDoOceniajacych(db, projekty, m, akcja, mailer, czas, rozmiar, wynik);
    }
  }

  return wynik;
}

async function mailDoOceniajacych(
  db: Db,
  projekty: Projekt[],
  m: Miesiac,
  akcja: "otwarcie" | "przypomnienie",
  mailer: Mailer | null,
  czas: Czas,
  rozmiar: number,
  wynik: { wyslane: number },
): Promise<void> {
  // Bez poczty nie zajmujemy slotów - patrz komentarz na początku pliku.
  if (!mailer) return;

  // 1. Sloty i adresaci wszystkich projektów.
  const zlecenia: Zlecenie[] = [];
  const slotyProjektow = new Map<string, string>();
  for (const p of projekty) {
    if (!czas.wystarczy()) break;
    let slot: string | null = null;
    try {
      slot = await zajmijSlot(db, p.id, m, akcja);
      if (!slot) continue;
      const adresaci = akcja === "otwarcie" ? await adresyOtwarcia(db, p.id, m) : await adresyPrzypomnienia(db, p.id, m);
      const budowniczka = akcja === "otwarcie" ? mailOtwarcie : mailPrzypomnienie;
      slotyProjektow.set(p.id, slot);
      // Pusta lista (np. wszyscy już oddali) - slot zostaje zajęty, sprawa załatwiona.
      zlecenia.push({
        projektId: p.id,
        maile: adresaci.map((a) => budowniczka({ ...doMaila(a), projekt: p.nazwa, miesiac: m })),
      });
    } catch (error) {
      console.error(`[sm] Cron: przygotowanie „${akcja}” nie powiodło się - spróbuje ponownie przy kolejnym uruchomieniu`, {
        projektId: p.id,
        miesiac: m,
        error: opisBledu(error),
      });
      if (slot) await zwolnijSlot(db, slot, p.id);
    }
  }

  // 2. Jedna wysyłka dla wszystkich; nieudane projekty zwalniają slot.
  const { wyslane, nieudane } = await wyslijZlecenia(mailer, zlecenia, czas, rozmiar, `${akcja} ${m}`);
  wynik.wyslane += wyslane;
  for (const projektId of nieudane) {
    const slot = slotyProjektow.get(projektId);
    if (slot) await zwolnijSlot(db, slot, projektId);
  }
}

async function wyniki(
  db: Db,
  projekty: Projekt[],
  m: Miesiac,
  now: Date,
  mailer: Mailer | null,
  czas: Czas,
  rozmiar: number,
  wynik: { wyslane: number; policzone: number },
): Promise<void> {
  // Bezpiecznik: liczenie w trakcie okna zamroziłoby fałszywe kary.
  if (!wynikiDostepne(m, now)) return;

  const zlecenia: Zlecenie[] = [];
  for (const p of projekty) {
    if (!czas.wystarczy()) break;
    let slot: string | null = null;
    try {
      slot = await zajmijSlot(db, p.id, m, "wyniki");
      if (!slot) continue;
      await policzIZapisz(db, p.id, m, KTO_CRON);
    } catch (error) {
      console.error("[sm] Cron: liczenie wyników nie powiodło się - spróbuje ponownie przy kolejnym uruchomieniu", {
        projektId: p.id,
        miesiac: m,
        error: opisBledu(error),
      });
      if (slot) await zwolnijSlot(db, slot, p.id);
      continue;
    }
    wynik.policzone += 1;

    if (!mailer) continue;
    try {
      zlecenia.push({ projektId: p.id, maile: await maileWynikow(db, p, m) });
    } catch (error) {
      console.error("[sm] Cron: nie udało się przygotować maila z wynikami", { projektId: p.id, miesiac: m, error: opisBledu(error) });
    }
  }

  if (!mailer) return;
  const { wyslane, nieudane } = await wyslijZlecenia(mailer, zlecenia, czas, rozmiar, `wyniki ${m}`);
  wynik.wyslane += wyslane;
  // Sloty wyników zostają - wyniki są już zamrożone (komentarz na początku pliku).
  if (nieudane.size > 0) console.error("[sm] Cron: mail z wynikami przepadł", { projekty: [...nieudane], miesiac: m });
}
