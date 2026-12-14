// Kalendarz okien ocen systemu motywacyjnego: liczy okna otwarcia/zamknięcia
// w czasie Europe/Warsaw (CET/CEST) bez zewnętrznych bibliotek dat.
// Czysta logika, bez I/O.

import type { Miesiac } from "./zasady";

export type AkcjaCrona = "otwarcie" | "przypomnienie" | "wyniki";

interface RokMiesiac {
  rok: number;
  miesiac: number; // 1-12
}

function parsujMiesiac(m: Miesiac): RokMiesiac {
  const [rok, miesiac] = m.split("-").map(Number);
  return { rok, miesiac };
}

function formatujMiesiac({ rok, miesiac }: RokMiesiac): Miesiac {
  return `${rok}-${String(miesiac).padStart(2, "0")}`;
}

/** Miesiąc kalendarzowy następujący po danym (grudzień + 1 = styczeń roku kolejnego). */
function nastepnyMiesiac({ rok, miesiac }: RokMiesiac): RokMiesiac {
  return miesiac === 12 ? { rok: rok + 1, miesiac: 1 } : { rok, miesiac: miesiac + 1 };
}

/** Miesiąc kalendarzowy poprzedzający dany (styczeń - 1 = grudzień roku poprzedniego). */
function poprzedniMiesiac({ rok, miesiac }: RokMiesiac): RokMiesiac {
  return miesiac === 1 ? { rok: rok - 1, miesiac: 12 } : { rok, miesiac: miesiac - 1 };
}

/**
 * Przesunięcie strefy Europe/Warsaw (w minutach, dodatnie dla czasu na wschód
 * od UTC) obowiązujące w chwili danego instantu UTC. CET = 60, CEST = 120.
 */
function przesunięcieWarszawyMinuty(instant: Date): number {
  const dtf = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Warsaw",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const wartosci: Partial<Record<string, string>> = {};
  for (const czesc of dtf.formatToParts(instant)) {
    if (czesc.type !== "literal") wartosci[czesc.type] = czesc.value;
  }
  const jakoUtc = Date.UTC(
    Number(wartosci.year),
    Number(wartosci.month) - 1,
    Number(wartosci.day),
    Number(wartosci.hour),
    Number(wartosci.minute),
    Number(wartosci.second),
  );
  return Math.round((jakoUtc - instant.getTime()) / 60000);
}

/**
 * Zamienia datę/czas lokalny w Warszawie na instant UTC (uwzględnia CET/CEST).
 * Korekta przesunięcia jest dokładna tylko poza dniem zmiany czasu (ostatnia
 * niedziela marca/października) - wszyscy wywołujący w tym pliku podają tu
 * zawsze dzień 1 albo 5 miesiąca, które nigdy nie wypadają w tym oknie.
 */
function warszawaNaUtc(rok: number, miesiac: number, dzien: number, godzina: number, minuta: number, sekunda: number, ms: number): Date {
  const przyblizenie = new Date(Date.UTC(rok, miesiac - 1, dzien, godzina, minuta, sekunda, ms));
  const przesuniecie = przesunięcieWarszawyMinuty(przyblizenie);
  return new Date(przyblizenie.getTime() - przesuniecie * 60000);
}

/** Dzień i miesiąc kalendarzowy w Warszawie dla danego instantu. */
function warszawaDataLokalna(now: Date): { rok: number; miesiac: number; dzien: number } {
  const [rokStr, miesiacStr, dzienStr] = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Warsaw" })
    .format(now)
    .split("-");
  return { rok: Number(rokStr), miesiac: Number(miesiacStr), dzien: Number(dzienStr) };
}

/**
 * Okno oceny za miesiąc `m`: od 1. dnia następnego miesiąca 00:00:00.000 do
 * 5. dnia tego samego (następnego) miesiąca 23:59:59.999, czas Europe/Warsaw.
 */
export function oknoDla(m: Miesiac): { otwarcie: Date; zamkniecie: Date } {
  const { rok, miesiac } = nastepnyMiesiac(parsujMiesiac(m));
  return {
    otwarcie: warszawaNaUtc(rok, miesiac, 1, 0, 0, 0, 0),
    zamkniecie: warszawaNaUtc(rok, miesiac, 5, 23, 59, 59, 999),
  };
}

export type StanOkna = "przed" | "otwarte" | "zamkniete";

/** Stan okna oceny za miesiąc `m` w chwili `now`: przed otwarciem, otwarte (włącznie z końcami) albo zamknięte. */
export function stanOknaDla(m: Miesiac, now: Date): StanOkna {
  const { otwarcie, zamkniecie } = oknoDla(m);
  if (now < otwarcie) return "przed";
  return now <= zamkniecie ? "otwarte" : "zamkniete";
}

/**
 * Czy wyniki za miesiąc `m` wolno już liczyć i pokazywać: tylko po zamknięciu
 * okna. Wcześniej liczenie zamroziłoby fałszywe kary (formularze jeszcze
 * spływają), a porównanie dwóch przeliczeń w trakcie okna zdradzałoby, kto
 * jaką ocenę wystawił.
 */
export function wynikiDostepne(m: Miesiac, now: Date): boolean {
  return stanOknaDla(m, now) === "zamkniete";
}

/** Ostatni miesiąc z zamkniętym oknem: miesiąc bieżącego okna, a gdy to okno jeszcze trwa - miesiąc wcześniejszy. */
export function ostatniZamknietyMiesiac(now: Date): Miesiac {
  const { miesiac, otwarte } = biezaceOkno(now);
  return otwarte ? formatujMiesiac(poprzedniMiesiac(parsujMiesiac(miesiac))) : miesiac;
}

/**
 * Bieżące okno względem chwili `now`: miesiąc oceniany to miesiąc poprzedzający
 * kalendarzowy miesiąc w Warszawie; okno otwarte, gdy dzień warszawski to 1-5.
 */
export function biezaceOkno(now: Date): { miesiac: Miesiac; otwarte: boolean } {
  const { rok, miesiac, dzien } = warszawaDataLokalna(now);
  const oceniany = poprzedniMiesiac({ rok, miesiac });
  return {
    miesiac: formatujMiesiac(oceniany),
    otwarte: dzien >= 1 && dzien <= 5,
  };
}

/**
 * Bieżący miesiąc kalendarzowy w Warszawie - za niego idzie runda testowa
 * (skład jest już znany, a prawdziwe okno za ten miesiąc otworzy się dopiero
 * 1. dnia następnego - runda-testowa.ts).
 */
export function miesiacKalendarzowy(now: Date): Miesiac {
  const { rok, miesiac } = warszawaDataLokalna(now);
  return formatujMiesiac({ rok, miesiac });
}

/**
 * Akcje crona na dany dzień (czas Warszawy): 1-3 -> otwarcie, 4-5 ->
 * przypomnienie, >=6 -> wyniki. Kilka dni na każdą akcję, żeby pominięte albo
 * przerwane uruchomienie dało się nadrobić następnego dnia; to, że każda
 * wysyłka idzie raz, pilnują sloty `sm_wysylki` (src/lib/sm/cron.ts).
 */
export function akcjeCrona(now: Date): AkcjaCrona[] {
  const { dzien } = warszawaDataLokalna(now);
  if (dzien >= 1 && dzien <= 3) return ["otwarcie"];
  if (dzien === 4 || dzien === 5) return ["przypomnienie"];
  if (dzien >= 6) return ["wyniki"];
  return [];
}

/**
 * Lista miesięcy projektu od `start` do `final` włącznie, po kolei.
 * Zakłada `final >= start` (chronologicznie) - przy odwrotnej kolejności
 * zwraca po prostu listę pustą, bez walidacji czy komunikatu o błędzie.
 */
export function miesiaceProjektu(start: Miesiac, final: Miesiac): Miesiac[] {
  const wynik: Miesiac[] = [];
  let bieżący = parsujMiesiac(start);
  const koniec = formatujMiesiac(parsujMiesiac(final));

  while (formatujMiesiac(bieżący) <= koniec) {
    wynik.push(formatujMiesiac(bieżący));
    if (formatujMiesiac(bieżący) === koniec) break;
    bieżący = nastepnyMiesiac(bieżący);
  }

  return wynik;
}

const NAZWY_PL = [
  "styczeń",
  "luty",
  "marzec",
  "kwiecień",
  "maj",
  "czerwiec",
  "lipiec",
  "sierpień",
  "wrzesień",
  "październik",
  "listopad",
  "grudzień",
];

/** Nazwa miesiąca w mianowniku: „grudzień 2026” (pl) / „December 2026” (en). */
export function nazwaMiesiaca(m: Miesiac, locale: "pl" | "en"): string {
  const { rok, miesiac } = parsujMiesiac(m);
  if (locale === "pl") {
    return `${NAZWY_PL[miesiac - 1]} ${rok}`;
  }
  // timeZone: "UTC" jest wymagane - bez tego host w strefie na zachód od UTC
  // (np. US) sformatowałby datę jako poprzedni dzień/miesiąc w swojej strefie.
  const nazwaEn = new Intl.DateTimeFormat("en", { month: "long", timeZone: "UTC" }).format(
    new Date(Date.UTC(rok, miesiac - 1, 1)),
  );
  return `${nazwaEn} ${rok}`;
}
