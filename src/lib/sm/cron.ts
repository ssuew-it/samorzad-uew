// Codzienne zadanie systemu motywacyjnego (Vercel Cron, /api/cron/sm):
// 1. dnia mail na otwarcie okna, 4. dnia przypomnienie, od 6. dnia liczenie
// i zamrożenie wyników + mail do projektowca i KG. Serwerowe wyłącznie.
//
// IDEMPOTENCJA (claim-then-act): przed każdą wysyłką/liczeniem zajmujemy slot
// w `sm_wysylki` (unikalne projekt + miesiąc + rodzaj) przez
// `insert ... on conflict do nothing returning`. Kto nie dostał wiersza z
// powrotem, ten nie robi nic - dwa uruchomienia tego samego dnia (albo dwa
// naraz) nie wyślą maili podwójnie. Pominięty dzień nie szkodzi: wyniki liczą
// się przy pierwszym uruchomieniu od 6. dnia (akcjeCrona daje „wyniki” każdego
// dnia >= 6, slot pilnuje, żeby tylko raz).
//
// BEZ POCZTY (mailer = null): wyniki liczą się normalnie i ich slot jest
// zajmowany (maila z wynikami potem już nie będzie - liczenie jest ważniejsze
// niż powiadomienie). Slotów otwarcia i przypomnienia NIE zajmujemy - jeśli
// pocztę włączy się tego samego dnia, kolejne uruchomienie jeszcze wyśle maile.
//
// BŁĄD POCZTY: slot otwarcia/przypomnienia zwalniamy (kolejne uruchomienie
// spróbuje znowu), błąd idzie do logów i przechodzimy do następnego projektu.
// Przy wynikach slot zostaje - wyniki są już zamrożone, a ponowienie
// oznaczałoby przeliczenie od nowa; mail z wynikami po prostu przepada (link
// w panelu i tak jest).
import "server-only";
import type { Db } from "./db";
import { akcjeCrona, biezaceOkno, miesiaceProjektu, wynikiDostepne, type AkcjaCrona } from "./kalendarz";
import { mailOtwarcie, mailPrzypomnienie, mailWyniki, type Mail, type Mailer } from "./powiadomienia";
import { statusOddania } from "./repo-oceny";
import { listaProjektow, skladProjektu, type Projekt } from "./repo-projekty";
import { policzIZapisz } from "./repo-wyniki";
import { aktywniWMiesiacu, kogoOcenia, type Czlonek, type Miesiac } from "./zasady";

/** Kto podpisuje przeliczenia zrobione przez cron w historii (`sm_przeliczenia.kto`). */
export const KTO_CRON = "cron";

/**
 * Oceniający w projekcie w miesiącu `m`: osoby aktywne, które mają kogo
 * oceniać według `kogoOcenia` (łącznie z oceniającym z zewnątrz), z
 * informacją, czy formularz już oddały.
 */
async function oceniajacy(db: Db, projektId: string, m: Miesiac): Promise<{ czlonek: Czlonek; oddano: boolean }[]> {
  const status = await statusOddania(db, projektId, m);
  const aktywni = status.map((s) => s.czlonek);
  return status.filter((s) => kogoOcenia(s.czlonek, aktywni).length > 0);
}

/** Adresy bez powtórzeń (bez względu na wielkość liter), w kolejności pierwszego wystąpienia. */
function unikalneAdresy(adresy: string[]): string[] {
  const widziane = new Set<string>();
  const wynik: string[] = [];
  for (const adres of adresy) {
    const klucz = adres.trim().toLowerCase();
    if (!klucz || widziane.has(klucz)) continue;
    widziane.add(klucz);
    wynik.push(adres.trim());
  }
  return wynik;
}

/** Wszyscy oceniający miesiąca - adresy do maila na otwarcie okna. */
export async function adresyOtwarcia(db: Db, projektId: string, m: Miesiac): Promise<string[]> {
  return unikalneAdresy((await oceniajacy(db, projektId, m)).map((o) => o.czlonek.email));
}

/** Oceniający bez oddanego formularza - adresy do przypomnienia (cron 4. dnia i „Przypomnij teraz”). */
export async function adresyPrzypomnienia(db: Db, projektId: string, m: Miesiac): Promise<string[]> {
  const lista = await oceniajacy(db, projektId, m);
  return unikalneAdresy(lista.filter((o) => !o.oddano).map((o) => o.czlonek.email));
}

/** Mail z wynikami: projektowiec (autor projektu) i KG aktywni w miesiącu; ten sam adres raz (wersja projektowca). */
async function maileWynikow(db: Db, p: Projekt, m: Miesiac): Promise<Mail[]> {
  const [wiersz] = await db.query<{ utworzono_przez: string }>("select utworzono_przez from sm_projekty where id = $1", [p.id]);
  const kg = aktywniWMiesiacu(await skladProjektu(db, p.id), m).filter((c) => c.funkcja === "kg");

  const maile: Mail[] = [];
  const widziane = new Set<string>();
  const dodaj = (adres: string | undefined, odbiorca: "projektowiec" | "kg") => {
    const klucz = adres?.trim().toLowerCase();
    if (!klucz || widziane.has(klucz)) return;
    widziane.add(klucz);
    maile.push(mailWyniki({ do: adres!.trim(), projekt: p.nazwa, projektId: p.id, miesiac: m, odbiorca }));
  };
  dodaj(wiersz?.utworzono_przez, "projektowiec");
  for (const c of kg) dodaj(c.email, "kg");
  return maile;
}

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

async function zwolnijSlot(db: Db, id: string): Promise<void> {
  await db.query("delete from sm_wysylki where id = $1", [id]);
}

/** Wysyła paczkę; błędy pojedynczych maili (np. adres spoza domeny) idą do logów, nie przerywają. */
async function wyslijPaczke(mailer: Mailer, maile: Mail[], opis: string): Promise<number> {
  if (maile.length === 0) return 0;
  const { wyslane, bledy } = await mailer.wyslij(maile);
  if (bledy.length > 0) console.error(`[sm] Część maili (${opis}) nie wyszła`, { bledy });
  return wyslane;
}

/**
 * Jedno uruchomienie crona dla chwili `now`. Miesiąc = miesiąc bieżącego okna
 * (`biezaceOkno(now).miesiac`), projekty = te, które w nim trwają.
 * Zwraca liczbę wysłanych maili i liczbę projektów z policzonymi wynikami.
 */
export async function uruchomCron(db: Db, now: Date, mailer: Mailer | null): Promise<{ wyslane: number; policzone: number }> {
  const akcje = akcjeCrona(now);
  const wynik = { wyslane: 0, policzone: 0 };
  if (akcje.length === 0) return wynik;

  const m = biezaceOkno(now).miesiac;
  const projekty = (await listaProjektow(db)).filter((p) => miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(m));

  for (const p of projekty) {
    for (const akcja of akcje) {
      if (akcja === "wyniki") {
        await wynikiProjektu(db, p, m, now, mailer, wynik);
      } else {
        await mailDoOceniajacych(db, p, m, akcja, mailer, wynik);
      }
    }
  }

  return wynik;
}

async function mailDoOceniajacych(
  db: Db,
  p: Projekt,
  m: Miesiac,
  akcja: "otwarcie" | "przypomnienie",
  mailer: Mailer | null,
  wynik: { wyslane: number },
): Promise<void> {
  // Bez poczty nie zajmujemy slotu - patrz komentarz na początku pliku.
  if (!mailer) return;

  const slot = await zajmijSlot(db, p.id, m, akcja);
  if (!slot) return;

  try {
    const adresy = akcja === "otwarcie" ? await adresyOtwarcia(db, p.id, m) : await adresyPrzypomnienia(db, p.id, m);
    const budowniczka = akcja === "otwarcie" ? mailOtwarcie : mailPrzypomnienie;
    const maile = adresy.map((adres) => budowniczka({ do: adres, projekt: p.nazwa, miesiac: m }));
    // Pusta lista (np. wszyscy już oddali) - slot zostaje zajęty, sprawa załatwiona.
    wynik.wyslane += await wyslijPaczke(mailer, maile, `${akcja} ${m}`);
  } catch (error) {
    console.error(`[sm] Cron: wysyłka „${akcja}” nie powiodła się - spróbuje ponownie przy kolejnym uruchomieniu`, {
      projektId: p.id,
      miesiac: m,
      error: error instanceof Error ? error.message : String(error),
    });
    await zwolnijSlot(db, slot);
  }
}

async function wynikiProjektu(
  db: Db,
  p: Projekt,
  m: Miesiac,
  now: Date,
  mailer: Mailer | null,
  wynik: { wyslane: number; policzone: number },
): Promise<void> {
  // Bezpiecznik: liczenie w trakcie okna zamroziłoby fałszywe kary.
  if (!wynikiDostepne(m, now)) return;

  const slot = await zajmijSlot(db, p.id, m, "wyniki");
  if (!slot) return;

  try {
    await policzIZapisz(db, p.id, m, KTO_CRON);
  } catch (error) {
    console.error("[sm] Cron: liczenie wyników nie powiodło się - spróbuje ponownie przy kolejnym uruchomieniu", {
      projektId: p.id,
      miesiac: m,
      error: error instanceof Error ? error.message : String(error),
    });
    await zwolnijSlot(db, slot);
    return;
  }
  wynik.policzone += 1;

  if (!mailer) return;
  try {
    wynik.wyslane += await wyslijPaczke(mailer, await maileWynikow(db, p, m), `wyniki ${m}`);
  } catch (error) {
    // Slot zostaje: wyniki są zamrożone, ponowienie oznaczałoby przeliczenie od nowa.
    console.error("[sm] Cron: mail z wynikami nie wyszedł", {
      projektId: p.id,
      miesiac: m,
      error: error instanceof Error ? error.message : String(error),
    });
  }
}
