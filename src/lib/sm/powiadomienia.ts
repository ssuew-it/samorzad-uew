// Maile systemu motywacyjnego: wysyłka przez OSOBNY projekt Apps Script
// (docs/apps-script/Powiadomienia-SM.gs) i czyste budowniczki treści.
//
// Osobny skrypt, nie Code.gs od formularzy - decyzja 29.11.2026: wdrożenie
// jednego nie może psuć drugiego. Jedna paczka maili = jedno żądanie (zamiast
// serii żądań po jednym mailu), skrypt sam sprawdza każdy adres i wysyła z konta
// Samorządu. Serwerowe wyłącznie - sekret skryptu nie może trafić do przeglądarki.
import "server-only";
import { pageUrl } from "@/lib/og";
import { terminTekst } from "./formaty";
import { nazwaMiesiaca, oknoDla } from "./kalendarz";
import { MIN_UZASADNIENIA, type Miesiac } from "./zasady";

export interface Mail {
  do: string;
  temat: string;
  /** Akapity rozdzielone pustą linią; pierwszy to sedno, reszta - drobny druk pod przyciskiem. */
  tresc: string;
  link: string;
  // Pola układu (skrypt od wersji 2). Starszy skrypt je pomija - wtedy
  // sama `tresc` dalej mówi wszystko, co trzeba.
  /** „Cześć, Anna!” nad treścią. */
  powitanie?: string;
  /** Wyróżniona ramka pod pierwszym akapitem - termin. */
  ramka?: string;
  /** Lista pod ramką, np. osoby do oceny. */
  lista?: { naglowek: string; pozycje: string[] };
  /** Napis na przycisku; domyślnie „Otwórz w Strefie Działacza”. */
  przycisk?: string;
}

export interface Mailer {
  /**
   * Wysyła całą paczkę jednym żądaniem; `bledy` - maile odrzucone albo
   * niewysłane przez skrypt. `limitCzasuMs` skraca domyślny limit żądania
   * (cron blisko końca czasu funkcji - patrz cron.ts).
   */
  wyslij(maile: Mail[], opcje?: { limitCzasuMs?: number }): Promise<{ wyslane: number; bledy: string[] }>;
}

/** Ile maili przyjmuje skrypt w jednej paczce (to samo ograniczenie stoi w Powiadomienia-SM.gs). */
export const LIMIT_PACZKI = 300;

// Apps Script bywa wolny przy zimnym starcie, a MailApp z HTML-em to ok.
// 0,3-1 s na mail. 240 s mieści się w czasie funkcji crona (maxDuration 300 s
// w route.ts) z zapasem na zwolnienie slotów po przerwanym żądaniu.
export const LIMIT_CZASU_MS = 240_000;

/**
 * Poczta systemu ocen albo `null`, gdy nie ma `SM_APPS_SCRIPT_URL` lub
 * `SM_APPS_SCRIPT_SECRET` (wtedy cron tylko liczy wyniki, a „Przypomnij teraz”
 * mówi, że poczta nie jest włączona). Każdy problem z odpowiedzią skryptu
 * (HTTP, nie-JSON, `ok: false`) to wyjątek - wywołujący decyduje, co dalej.
 */
export function mailerSm(): Mailer | null {
  const url = process.env.SM_APPS_SCRIPT_URL;
  const secret = process.env.SM_APPS_SCRIPT_SECRET;
  if (!url || !secret) return null;

  return {
    async wyslij(maile, opcje) {
      if (maile.length === 0) return { wyslane: 0, bledy: [] };
      if (maile.length > LIMIT_PACZKI) {
        throw new Error(`[sm] Paczka ${maile.length} maili - skrypt przyjmuje najwyżej ${LIMIT_PACZKI}`);
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, maile }),
        signal: AbortSignal.timeout(opcje?.limitCzasuMs ?? LIMIT_CZASU_MS),
        cache: "no-store",
      });
      const tekst = await res.text();

      let dane: { ok?: unknown; wyslane?: unknown; bledy?: unknown; blad?: unknown };
      try {
        dane = JSON.parse(tekst);
      } catch {
        // Typowo strona logowania Google - wdrożenie bez dostępu „Każdy”.
        throw new Error(`[sm] Skrypt powiadomień nie odpowiedział JSON-em (HTTP ${res.status})`);
      }
      if (!res.ok || dane?.ok !== true) {
        throw new Error(`[sm] Skrypt powiadomień odrzucił paczkę (HTTP ${res.status}, ${String(dane?.blad ?? "bez opisu")})`);
      }

      return {
        wyslane: Number(dane.wyslane) || 0,
        bledy: Array.isArray(dane.bledy) ? dane.bledy.map(String) : [],
      };
    },
  };
}

// ---------------------------------------------------------------------------
// Treści maili (po polsku - adresaci to Działacze Samorządu)
// ---------------------------------------------------------------------------

const STOPKA = "Wiadomość wysłana automatycznie ze Strefy Działacza.";

const LINK_OCENY = pageUrl("pl", "/strefa-dzialacza/oceny");

/** „5 stycznia 2027, 23:59” - koniec okna ocen za miesiąc `m`. */
function koniecOkna(m: Miesiac): string {
  return terminTekst(oknoDla(m).zamkniecie, "pl");
}

/**
 * Kara za brak formularza (zasady.ts, policzWyniki): każdy oceniany dostaje od
 * tej osoby 5, a jej ŚREDNIA to 5, bez punktów dodatkowych - mnożnik i × 0,5
 * stosują się dalej, więc wynik końcowy zwykle nie wynosi 5. Oceniający z
 * zewnątrz nie ma wyniku, więc o jego własnej średniej nie piszemy.
 */
function kara(zewnetrzny: boolean): string {
  const oceniani = "Jeśli nie oddasz formularza w terminie, każda osoba, którą oceniasz, dostanie od Ciebie 5";
  return zewnetrzny ? `${oceniani}.` : `${oceniani}, a Twoja średnia za ten miesiąc wyniesie 5, bez punktów dodatkowych.`;
}

/** Pierwsze słowo „Imię Nazwisko” - do powitania i tematu; pusty napis, gdy brak. */
export function imieZ(imieNazwisko: string | undefined): string {
  return (imieNazwisko ?? "").trim().split(/\s+/)[0] ?? "";
}

/** „1 osobę”, „3 osoby”, „5 osób”, „22 osoby”. */
function osoby(n: number): string {
  const r10 = n % 10;
  const r100 = n % 100;
  if (n === 1) return "1 osobę";
  if (r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14)) return `${n} osoby`;
  return `${n} osób`;
}

/** Adresat maila do oceniających; `zewnetrzny` - oceniający z zewnątrz (bez własnego wyniku). */
interface DoOceniajacego {
  do: string;
  projekt: string;
  miesiac: Miesiac;
  zewnetrzny?: boolean;
  /** Imię do powitania i tematu. */
  imie?: string;
  /** Kogo ta osoba ocenia w tym miesiącu (gotowe opisy, np. „Jan Nowak, Członek Zarządu, Finanse”). */
  doOceny?: string[];
  /** Runda testowa: temat z „[TEST]” i bez daty końca (trwa do zamknięcia przez projektowca). */
  testowa?: boolean;
}

const TEST_RAMKA = "Runda testowa - trwa, aż projektowiec ją zamknie";
const TEST_NOTKA = "To runda testowa systemu motywacyjnego - oceny i wyniki zostaną usunięte przed prawdziwym oknem ocen.";

/** „[TEST] ” przed tematem maila z rundy testowej. */
const temat = (testowa: boolean | undefined, t: string) => (testowa ? `[TEST] ${t}` : t);

/** Powitanie i lista osób do oceny - wspólne dla otwarcia i przypomnienia. */
function personalizacja(p: DoOceniajacego): Pick<Mail, "powitanie" | "lista"> {
  return {
    ...(p.imie ? { powitanie: `Cześć, ${p.imie}!` } : {}),
    ...(p.doOceny && p.doOceny.length > 0 ? { lista: { naglowek: "Kogo oceniasz w tym miesiącu", pozycje: p.doOceny } } : {}),
  };
}

/** Od 1. dnia: okno ocen za miesiąc `miesiac` w projekcie jest otwarte. */
export function mailOtwarcie(p: DoOceniajacego): Mail {
  const nazwa = nazwaMiesiaca(p.miesiac, "pl");
  const ile = p.doOceny?.length ?? 0;
  const zakres =
    ile > 0
      ? `Tym razem oceniasz ${osoby(ile)} - każdej dajesz ocenę od 1 do 10`
      : "Każdej osobie, którą oceniasz, dajesz ocenę od 1 do 10";
  const termin = p.testowa ? "zamknięcia rundy testowej przez projektowca" : koniecOkna(p.miesiac);
  return {
    do: p.do,
    temat: temat(p.testowa, p.imie ? `${p.imie}, ocena za ${nazwa} jest otwarta - ${p.projekt}` : `Ocena za ${nazwa} jest otwarta - ${p.projekt}`),
    tresc: [
      ...(p.testowa ? [TEST_NOTKA] : []),
      `Rusza ocena za ${nazwa} w projekcie „${p.projekt}”. ${zakres} i krótko ją uzasadniasz (co najmniej ${MIN_UZASADNIENIA} znaków). Formularz czeka w Strefie Działacza do ${termin}.`,
      `Formularz oddajesz raz - po wysłaniu ocen nie można już zmienić. ${kara(p.zewnetrzny === true)}`,
      STOPKA,
    ].join("\n\n"),
    link: LINK_OCENY,
    ...personalizacja(p),
    ramka: p.testowa ? TEST_RAMKA : `Termin: ${termin}`,
    przycisk: "Wypełnij formularz",
  };
}

/** Od 4. dnia (cron) albo „Przypomnij teraz”: do osób, które nie oddały jeszcze formularza. */
export function mailPrzypomnienie(p: DoOceniajacego): Mail {
  const nazwa = nazwaMiesiaca(p.miesiac, "pl");
  return {
    do: p.do,
    temat: temat(
      p.testowa,
      p.imie ? `Przypomnienie: ${p.imie}, czekamy na Twoją ocenę za ${nazwa} - ${p.projekt}` : `Przypomnienie: ocena za ${nazwa} - ${p.projekt}`,
    ),
    tresc: [
      ...(p.testowa ? [TEST_NOTKA] : []),
      p.testowa
        ? `Nie ma jeszcze Twojego formularza ocen za ${nazwa} w projekcie „${p.projekt}”. Runda testowa trwa, aż projektowiec ją zamknie - wypełnij go, póki jest czas.`
        : `Nie ma jeszcze Twojego formularza ocen za ${nazwa} w projekcie „${p.projekt}”. Okno zamyka się ${koniecOkna(p.miesiac)} - wypełnij go, póki jest czas.`,
      kara(p.zewnetrzny === true),
      STOPKA,
    ].join("\n\n"),
    link: LINK_OCENY,
    ...personalizacja(p),
    ramka: p.testowa ? TEST_RAMKA : `Okno zamyka się ${koniecOkna(p.miesiac)}`,
    przycisk: "Wypełnij formularz",
  };
}

/** Po zamknięciu okna: wyniki policzone - projektowiec dostaje panel projektu, KG swój widok wyników. */
export function mailWyniki(p: {
  do: string;
  projekt: string;
  projektId: string;
  miesiac: Miesiac;
  odbiorca: "projektowiec" | "kg";
  imie?: string;
  testowa?: boolean;
}): Mail {
  const nazwa = nazwaMiesiaca(p.miesiac, "pl");
  const m = encodeURIComponent(p.miesiac);
  const projektowiec = p.odbiorca === "projektowiec";
  return {
    do: p.do,
    temat: temat(p.testowa, `Wyniki za ${nazwa} gotowe - ${p.projekt}`),
    tresc: [
      ...(p.testowa ? [TEST_NOTKA] : []),
      `Wyniki systemu motywacyjnego za ${nazwa} w projekcie „${p.projekt}” są policzone. ${
        projektowiec
          ? "Tabela wyników, oceny i odpowiedzi czekają w panelu projektu."
          : "Wyniki zespołu zobaczysz w Strefie Działacza, w widoku wyników projektu."
      }`,
      ...(projektowiec ? ["Po zmianie składu albo mnożników możesz przeliczyć miesiąc ponownie."] : []),
      STOPKA,
    ].join("\n\n"),
    link: projektowiec
      ? pageUrl("pl", `/strefa-dzialacza/system-motywacyjny/${p.projektId}?m=${m}`)
      : pageUrl("pl", `/strefa-dzialacza/oceny/${p.projektId}/wyniki?m=${m}`),
    ...(p.imie ? { powitanie: `Cześć, ${p.imie}!` } : {}),
    przycisk: projektowiec ? "Otwórz panel projektu" : "Zobacz wyniki",
  };
}
