// Rundy testowe systemu motywacyjnego (14.12.2026): ręcznie otwierane okno
// ocen projektu, żeby przetestować cały obieg - maile, formularze, wyniki -
// przed prawdziwym oknem 1-5 dnia miesiąca. Serwerowe wyłącznie.
//
// Runda idzie za BIEŻĄCY miesiąc kalendarzowy (skład jest już znany, a jego
// prawdziwe okno otworzy się dopiero 1. dnia następnego). Dane rundy leżą
// w zwykłych tabelach pod tym miesiącem, więc:
// - rundy nie da się uruchomić, gdy za ten miesiąc są już jakieś formularze
//   (nic prawdziwego nie zostanie nadpisane ani skasowane),
// - usunięcie rundy kasuje WSZYSTKO projektu za ten miesiąc (formularze z
//   ocenami i odpowiedziami, wyniki, historię przeliczeń, sloty wysyłek),
// - cron przed otwarciem prawdziwego okna sam usuwa rundę za ten miesiąc
//   (wyczyscRundyPrzedOknem), gdyby ktoś zapomniał.
//
// Dopóki runda istnieje, okno projektu to okno rundy (oknoProjektu): otwarta
// - formularze przyjmowane; zamknięta - wyniki rundy widoczne.
import "server-only";
import type { Access } from "../access";
import type { Db } from "./db";
import { miesiacKalendarzowy, miesiaceProjektu } from "./kalendarz";
import { rundaTestowa } from "./okno-projektu";
import { projekt as wczytajProjekt } from "./repo-projekty";
import { policzIZapisz } from "./repo-wyniki";
import type { Miesiac } from "./zasady";

/**
 * Do końca 2026 roku rundę uruchamia też projektowiec (okres przejściowy przed
 * pierwszym prawdziwym oknem), potem już tylko superadmin.
 */
export const KONIEC_OKRESU_PRZEJSCIOWEGO = new Date("2026-12-31T23:00:00Z"); // 1.01.2027 00:00 w Warszawie

export function mozeRundeTestowa(access: Pick<Access, "isSuperadmin">, now: Date): boolean {
  return access.isSuperadmin || now < KONIEC_OKRESU_PRZEJSCIOWEGO;
}

export type BladRundy = "nie_znaleziono" | "poza_projektem" | "juz_trwa" | "sa_dane" | "brak_rundy" | "zamknieta";

/** Otwiera rundę testową za bieżący miesiąc kalendarzowy. */
export async function uruchomRunde(
  db: Db,
  projektId: string,
  kto: string,
  now: Date,
): Promise<{ ok: true; miesiac: Miesiac } | { ok: false; blad: BladRundy }> {
  const p = await wczytajProjekt(db, projektId);
  if (!p) return { ok: false, blad: "nie_znaleziono" };
  const m = miesiacKalendarzowy(now);
  if (!miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(m)) return { ok: false, blad: "poza_projektem" };
  if (await rundaTestowa(db, projektId)) return { ok: false, blad: "juz_trwa" };
  // Prawdziwe okno za bieżący miesiąc otwiera się dopiero 1. dnia następnego,
  // ale gdyby za ten miesiąc były już formularze albo wyniki (np. import),
  // nie ruszamy ich - usunięcie rundy skasowałoby je razem z nią.
  const [dane] = await db.query<{ n: number | string }>(
    `select (select count(*) from sm_formularze where projekt_id = $1 and miesiac = $2)
          + (select count(*) from sm_wyniki where projekt_id = $1 and miesiac = $2) as n`,
    [projektId, m],
  );
  if (Number(dane?.n ?? 0) > 0) return { ok: false, blad: "sa_dane" };
  const [w] = await db.query<{ projekt_id: string }>(
    `insert into sm_rundy_testowe (projekt_id, miesiac, uruchomil) values ($1, $2, $3)
     on conflict (projekt_id) do nothing returning projekt_id`,
    [projektId, m, kto],
  );
  if (!w) return { ok: false, blad: "juz_trwa" };
  return { ok: true, miesiac: m };
}

/** Zamyka rundę i liczy jej wyniki (w historii przeliczeń z dopiskiem „runda testowa”). */
export async function zamknijRunde(
  db: Db,
  projektId: string,
  kto: string,
): Promise<{ ok: true; miesiac: Miesiac } | { ok: false; blad: BladRundy }> {
  const runda = await rundaTestowa(db, projektId);
  if (!runda) return { ok: false, blad: "brak_rundy" };
  if (runda.zamknieta) return { ok: false, blad: "zamknieta" };
  await db.query("update sm_rundy_testowe set zamknieta = now() where projekt_id = $1", [projektId]);
  await policzIZapisz(db, projektId, runda.miesiac, `${kto} (runda testowa)`);
  return { ok: true, miesiac: runda.miesiac };
}

/** Usuwa rundę i wszystko, co projekt ma za jej miesiąc. */
export async function usunRunde(db: Db, projektId: string): Promise<{ ok: true } | { ok: false; blad: BladRundy }> {
  const runda = await rundaTestowa(db, projektId);
  if (!runda) return { ok: false, blad: "brak_rundy" };
  await db.transaction(async (tx) => {
    const args = [projektId, runda.miesiac];
    // sm_oceny i sm_odpowiedzi znikają kaskadą z sm_formularze.
    await tx.query("delete from sm_formularze where projekt_id = $1 and miesiac = $2", args);
    await tx.query("delete from sm_wyniki where projekt_id = $1 and miesiac = $2", args);
    await tx.query("delete from sm_przeliczenia where projekt_id = $1 and miesiac = $2", args);
    await tx.query("delete from sm_wysylki where projekt_id = $1 and miesiac = $2", args);
    await tx.query("delete from sm_rundy_testowe where projekt_id = $1", [projektId]);
  });
  return { ok: true };
}

/**
 * Cron przed prawdziwym oknem za `m`: usuwa zapomniane rundy testowe za ten
 * miesiąc razem z ich danymi. Zwraca projekty, z których zniknęła runda.
 */
export async function wyczyscRundyPrzedOknem(db: Db, m: Miesiac): Promise<string[]> {
  const rundy = await db.query<{ projekt_id: string }>("select projekt_id from sm_rundy_testowe where miesiac = $1", [m]);
  for (const r of rundy) await usunRunde(db, r.projekt_id);
  return rundy.map((r) => r.projekt_id);
}
