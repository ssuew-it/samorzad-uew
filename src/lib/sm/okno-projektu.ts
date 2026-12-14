// Okno ocen projektu: prawdziwe (kalendarz 1-5 dnia) albo rundy testowej
// (runda-testowa.ts). Osobny, mały moduł bez zależności od repozytoriów -
// czytają go repo-oceny i repo-projekty, a runda-testowa korzysta z nich,
// więc wspólna część nie może mieszkać w niej (cykl importów). Serwerowe.
import "server-only";
import type { Db } from "./db";
import { biezaceOkno, oknoDla, wynikiDostepne } from "./kalendarz";
import type { Miesiac } from "./zasady";

export interface RundaTestowa {
  projektId: string;
  miesiac: Miesiac;
  otwarta: Date;
  zamknieta: Date | null;
  uruchomil: string;
}

/** Okno ocen projektu: prawdziwe (kalendarz) albo rundy testowej. */
export interface OknoProjektu {
  miesiac: Miesiac;
  otwarte: boolean;
  testowa: boolean;
  /** Koniec prawdziwego okna; `null` w rundzie testowej (trwa do zamknięcia ręcznego). */
  zamkniecie: Date | null;
}

const naDate = (v: unknown): Date | null => (v == null ? null : v instanceof Date ? v : new Date(String(v)));

export async function rundaTestowa(db: Db, projektId: string): Promise<RundaTestowa | null> {
  const [w] = await db.query<{ miesiac: string; otwarta: unknown; zamknieta: unknown; uruchomil: string }>(
    "select miesiac, otwarta, zamknieta, uruchomil from sm_rundy_testowe where projekt_id = $1",
    [projektId],
  );
  if (!w) return null;
  return { projektId, miesiac: w.miesiac, otwarta: naDate(w.otwarta)!, zamknieta: naDate(w.zamknieta), uruchomil: w.uruchomil };
}

/** Czyste przejście z rundy (albo jej braku) na okno projektu. */
export function oknoZRundy(runda: RundaTestowa | null, now: Date): OknoProjektu {
  if (runda) return { miesiac: runda.miesiac, otwarte: runda.zamknieta === null, testowa: true, zamkniecie: null };
  const { miesiac, otwarte } = biezaceOkno(now);
  return { miesiac, otwarte, testowa: false, zamkniecie: oknoDla(miesiac).zamkniecie };
}

export async function oknoProjektu(db: Db, projektId: string, now: Date): Promise<OknoProjektu> {
  return oknoZRundy(await rundaTestowa(db, projektId), now);
}

/** Czy wyniki projektu za `m` wolno liczyć i pokazywać: po zamknięciu rundy albo prawdziwego okna. */
export async function wynikiDostepneProjektu(db: Db, projektId: string, m: Miesiac, now: Date): Promise<boolean> {
  const runda = await rundaTestowa(db, projektId);
  if (runda && runda.miesiac === m) return runda.zamknieta !== null;
  return wynikiDostepne(m, now);
}

