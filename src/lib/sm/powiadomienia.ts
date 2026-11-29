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
import type { Miesiac } from "./zasady";

export interface Mail {
  do: string;
  temat: string;
  tresc: string;
  link: string;
}

export interface Mailer {
  /** Wysyła całą paczkę jednym żądaniem; `bledy` - maile odrzucone albo niewysłane przez skrypt. */
  wyslij(maile: Mail[]): Promise<{ wyslane: number; bledy: string[] }>;
}

/** Ile maili przyjmuje skrypt w jednej paczce (to samo ograniczenie stoi w Powiadomienia-SM.gs). */
export const LIMIT_PACZKI = 300;

// Apps Script bywa wolny przy zimnym starcie, a paczka kilkudziesięciu maili
// to kilka sekund samego MailApp - 60 s to też limit funkcji crona (maxDuration).
const LIMIT_CZASU_MS = 60_000;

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
    async wyslij(maile) {
      if (maile.length === 0) return { wyslane: 0, bledy: [] };
      if (maile.length > LIMIT_PACZKI) {
        throw new Error(`[sm] Paczka ${maile.length} maili - skrypt przyjmuje najwyżej ${LIMIT_PACZKI}`);
      }

      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ secret, maile }),
        signal: AbortSignal.timeout(LIMIT_CZASU_MS),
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

const KARA =
  "Bez formularza w terminie każda osoba, którą oceniasz, dostaje od Ciebie 5, a Twój wynik za ten miesiąc też wynosi 5.";

/** 1. dnia: okno ocen za miesiąc `miesiac` w projekcie jest otwarte. */
export function mailOtwarcie(p: { do: string; projekt: string; miesiac: Miesiac }): Mail {
  const nazwa = nazwaMiesiaca(p.miesiac, "pl");
  return {
    do: p.do,
    temat: `Ocena za ${nazwa} jest otwarta - ${p.projekt}`,
    tresc: [
      `Okno ocen za ${nazwa} w projekcie „${p.projekt}” jest otwarte. Formularz czeka w Strefie Działacza do ${koniecOkna(p.miesiac)}.`,
      `Oceny możesz poprawiać do końca okna. ${KARA}`,
      STOPKA,
    ].join("\n\n"),
    link: LINK_OCENY,
  };
}

/** 4. dnia (cron) albo „Przypomnij teraz”: do osób, które nie oddały jeszcze formularza. */
export function mailPrzypomnienie(p: { do: string; projekt: string; miesiac: Miesiac }): Mail {
  const nazwa = nazwaMiesiaca(p.miesiac, "pl");
  return {
    do: p.do,
    temat: `Przypomnienie: ocena za ${nazwa} - ${p.projekt}`,
    tresc: [
      `Nie ma jeszcze Twojego formularza ocen za ${nazwa} w projekcie „${p.projekt}”. Okno zamyka się ${koniecOkna(p.miesiac)}.`,
      KARA,
      STOPKA,
    ].join("\n\n"),
    link: LINK_OCENY,
  };
}

/** Po zamknięciu okna: wyniki policzone - projektowiec dostaje panel projektu, KG swój widok wyników. */
export function mailWyniki(p: {
  do: string;
  projekt: string;
  projektId: string;
  miesiac: Miesiac;
  odbiorca: "projektowiec" | "kg";
}): Mail {
  const nazwa = nazwaMiesiaca(p.miesiac, "pl");
  const m = encodeURIComponent(p.miesiac);
  const projektowiec = p.odbiorca === "projektowiec";
  return {
    do: p.do,
    temat: `Wyniki za ${nazwa} gotowe - ${p.projekt}`,
    tresc: [
      `Wyniki systemu motywacyjnego za ${nazwa} w projekcie „${p.projekt}” są policzone.`,
      projektowiec
        ? "Tabela wyników, oceny i odpowiedzi czekają w panelu projektu. Po zmianie składu albo mnożników możesz przeliczyć miesiąc ponownie."
        : "Wyniki zespołu zobaczysz w Strefie Działacza, w widoku wyników projektu.",
      STOPKA,
    ].join("\n\n"),
    link: projektowiec
      ? pageUrl("pl", `/strefa-dzialacza/system-motywacyjny/${p.projektId}?m=${m}`)
      : pageUrl("pl", `/strefa-dzialacza/oceny/${p.projektId}/wyniki?m=${m}`),
  };
}
