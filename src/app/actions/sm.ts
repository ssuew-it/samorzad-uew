"use server";

/**
 * Akcje serwera systemu motywacyjnego: wysyłka formularza oceny (każdy
 * zalogowany, kto akurat ocenia w danym projekcie/miesiącu) i panel
 * projektowca (rola `projekty` albo superadmin - patrz `jestProjektowcem`).
 * `zapiszMnoznikAkcja` wyłącznie dla superadmina - tabela mnożników to
 * ustawienie globalne, nie projektu.
 *
 * Każda akcja: sesja z `getAccess()` (brak -> "unauthorized"), uprawnienie
 * (brak -> "forbidden"), baza z `getDb()` (brak konfiguracji -> "not_configured"),
 * nieoczekiwany wyjątek -> zalogowany bez szczegółów i "error". Tożsamość
 * (e-mail) WYŁĄCZNIE z sesji, nigdy z danych formularza - inaczej dałoby się
 * wysłać ocenę jako kto inny.
 *
 * `przypomnijTerazAkcja` - przycisk „Przypomnij teraz” projektowca: maile do
 * osób bez oddanego formularza, tylko w trakcie okna (poczta: src/lib/sm/powiadomienia.ts).
 */
import { revalidatePath } from "next/cache";
import { getAccess } from "@/lib/access";
import { getDb, smNow } from "@/lib/sm/db";
import { jestProjektowcem } from "@/lib/sm/dostep";
import { adresyOtwarcia, adresyPrzypomnienia, doMaila, maileWynikow } from "@/lib/sm/cron";
import { biezaceOkno, miesiaceProjektu } from "@/lib/sm/kalendarz";
import { oknoProjektu, wynikiDostepneProjektu } from "@/lib/sm/okno-projektu";
import { mozeRundeTestowa, uruchomRunde, usunRunde, zamknijRunde, type BladRundy } from "@/lib/sm/runda-testowa";
import { pageUrl } from "@/lib/og";
import { imieZ, mailerSm, mailOtwarcie, mailPrzypomnienie, mailWyniki, type Mail } from "@/lib/sm/powiadomienia";
import {
  dodajCzlonka,
  usunCzlonka,
  usunProjekt,
  zakonczOkres,
  zapiszPytanie,
  zapiszProjekt,
  usunPytanie,
  projekt as wczytajProjekt,
  type Pytanie,
  type Projekt,
} from "@/lib/sm/repo-projekty";
import { zapiszFormularz, type ZgloszenieOcen } from "@/lib/sm/repo-oceny";
import { policzIZapisz, zapiszMnoznik } from "@/lib/sm/repo-wyniki";
import { MIN_UZASADNIENIA, type CzlonekOkres, type Funkcja, type Miesiac, type Mnoznik, type Skala } from "@/lib/sm/zasady";
import { jestUuid, parsujZgloszenie } from "@/lib/sm/walidacja";
import { parsujSklad } from "@/lib/sm/import-skladu";

// Ścieżki stron panelu - dynamiczne per sesja, więc wystarczy odświeżenie po
// ścieżce (bez tagów, patrz node_modules/next/dist/docs/01-app/01-getting-started/09-revalidating.md).
// Typ "layout", nie "page": "page" odświeża tylko stronę dokładnie pod tym
// wzorcem, a "layout" także wszystko pod nią - listę, strony projektów,
// mnożniki, formularze ocen i wyniki KG (`/oceny/[projektId]/wyniki`).
const SCIEZKA_OCENY = "/[locale]/strefa-dzialacza/oceny";
const SCIEZKA_PROJEKTOWIEC = "/[locale]/strefa-dzialacza/system-motywacyjny";

function odswiezStronySm(): void {
  revalidatePath(SCIEZKA_OCENY, "layout");
  revalidatePath(SCIEZKA_PROJEKTOWIEC, "layout");
}

const SKALE: readonly Skala[] = ["male", "srednie", "wieksze", "duze"];
const FUNKCJE: readonly Funkcja[] = ["kg", "wice", "cz", "team", "zewnetrzny"];
const TYPY_PYTANIA = ["tekst", "skala"] as const;
const MIESIAC_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
const DOMENA = "@samorzad.ue.wroc.pl";
const LIMIT_NAZWY = 200;

function tekst(formData: FormData, pole: string): string {
  return (formData.get(pole) ?? "").toString();
}

/** Niepusty tekst, maks. `LIMIT_NAZWY` znaków po przycięciu białych znaków. */
function niepustaNazwa(v: string): string | null {
  const t = v.trim();
  return t && t.length <= LIMIT_NAZWY ? t : null;
}

/** Adres w domenie Samorządu, znormalizowany do małych liter. */
function adresWDomenie(v: string): string | null {
  const t = v.trim().toLowerCase();
  return t.endsWith(DOMENA) && t.length > DOMENA.length ? t : null;
}

function jestMiesiacem(v: string): v is Miesiac {
  return MIESIAC_RE.test(v);
}

/** Liczba dziesiętna z pola formularza - z kropką albo z przecinkiem („1,5”); inaczej NaN. */
function liczbaDziesietna(v: string): number {
  const t = v.trim().replace(",", ".");
  return /^\d+(\.\d+)?$/.test(t) ? Number(t) : Number.NaN;
}

function jakoLiczbaCalkowita(v: string): number | null {
  if (!/^-?\d+$/.test(v.trim())) return null;
  return Number(v);
}

// ---------------------------------------------------------------------------
// wyslijOceny - formularz oceny (każdy zalogowany, kto akurat ocenia)
// ---------------------------------------------------------------------------

export type WyslijOcenyResult =
  | { status: "ok" }
  | { status: "zamkniete" | "nie_oceniasz" | "zla_lista" | "zla_ocena" | "brak_uzasadnienia" | "brak_uzasadnienia_wyroznienia" | "juz_oddane" }
  | { status: "unauthorized" | "not_configured" | "error" };

export async function wyslijOceny(projektId: string, z: ZgloszenieOcen): Promise<WyslijOcenyResult> {
  try {
    const access = await getAccess();
    if (!access) return { status: "unauthorized" };

    // `z` jest `unknown` z punktu widzenia wejścia sieciowego (klient mógł
    // wysłać cokolwiek) - typ TypeScript na parametrze nie chroni przed tym
    // w runtime, więc sprawdzamy kształt tak samo, jak dane z FormData.
    const zgloszenie = parsujZgloszenie(z);
    if (!zgloszenie) return { status: "zla_lista" };
    // Uzasadnienie obowiązkowe (od 14.12.2026) - pilnujemy go tu, przy wejściu
    // od osoby oceniającej; repozytorium przyjmuje też oceny z importu i testów.
    if (zgloszenie.oceny.some((o) => o.uzasadnienie.trim().length < MIN_UZASADNIENIA)) return { status: "brak_uzasadnienia" };
    // Wyróżnienie też wymaga uzasadnienia (uwagi z 15.12.2026).
    if (zgloszenie.wyroznienieId && (zgloszenie.wyroznienieUzasadnienie ?? "").trim().length < MIN_UZASADNIENIA) {
      return { status: "brak_uzasadnienia_wyroznienia" };
    }

    if (!jestUuid(projektId)) return { status: "zla_lista" };

    const db = await getDb();
    if (!db) return { status: "not_configured" };

    const now = await smNow();
    // E-mail WYŁĄCZNIE z sesji - nigdy z argumentu `z` ani z danych klienta.
    const wynik = await zapiszFormularz(db, projektId, access.session.email, zgloszenie, now);
    if (!wynik.ok) return { status: wynik.blad };

    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd wysyłki formularza ocen", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// Wspólna bramka projektowca
// ---------------------------------------------------------------------------

type BladDostepu = { status: "unauthorized" | "forbidden" | "not_configured" };

async function bramkaProjektowca(): Promise<
  | { ok: true; email: string; imie: string; isSuperadmin: boolean; db: NonNullable<Awaited<ReturnType<typeof getDb>>> }
  | { ok: false; wynik: BladDostepu }
> {
  const access = await getAccess();
  if (!access) return { ok: false, wynik: { status: "unauthorized" } };
  if (!jestProjektowcem(access)) return { ok: false, wynik: { status: "forbidden" } };

  const db = await getDb();
  if (!db) return { ok: false, wynik: { status: "not_configured" } };

  return { ok: true, email: access.session.email, imie: imieZ(access.session.name), isSuperadmin: access.isSuperadmin, db };
}

// ---------------------------------------------------------------------------
// zapiszProjektAkcja
// ---------------------------------------------------------------------------

export type ZapiszProjektResult =
  | { status: "ok"; id: string }
  | { status: "zle_dane" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function zapiszProjektAkcja(formData: FormData): Promise<ZapiszProjektResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const idIstniejacy = tekst(formData, "id").trim();
    const nazwa = niepustaNazwa(tekst(formData, "nazwa"));
    const skala = tekst(formData, "skala") as Skala;
    const startMiesiac = tekst(formData, "startMiesiac");
    const finalMiesiac = tekst(formData, "finalMiesiac");
    const startWPolowie = tekst(formData, "startWPolowie") === "on";

    if (idIstniejacy && !jestUuid(idIstniejacy)) return { status: "zle_dane" };
    if (!nazwa) return { status: "zle_dane" };
    if (!SKALE.includes(skala)) return { status: "zle_dane" };
    if (!jestMiesiacem(startMiesiac) || !jestMiesiacem(finalMiesiac)) return { status: "zle_dane" };
    if (finalMiesiac < startMiesiac) return { status: "zle_dane" };

    const dane: Omit<Projekt, "id"> & { id?: string } = {
      nazwa,
      skala,
      startMiesiac,
      startWPolowie,
      finalMiesiac,
      ...(idIstniejacy ? { id: idIstniejacy } : {}),
    };

    const id = await zapiszProjekt(bramka.db, dane, bramka.email);
    odswiezStronySm();
    return { status: "ok", id };
  } catch (error) {
    console.error("[sm] Błąd zapisu projektu", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// dodajCzlonkaAkcja
// ---------------------------------------------------------------------------

export type DodajCzlonkaResult =
  | { status: "ok"; id: string }
  | { status: "zle_dane" | "nakladajace_okresy" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function dodajCzlonkaAkcja(formData: FormData): Promise<DodajCzlonkaResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const projektId = tekst(formData, "projektId").trim();
    const email = adresWDomenie(tekst(formData, "email"));
    const imieNazwisko = niepustaNazwa(tekst(formData, "imieNazwisko"));
    const funkcja = tekst(formData, "funkcja") as Funkcja;
    const pionBrut = tekst(formData, "pion").trim();
    const odMiesiaca = tekst(formData, "odMiesiaca");
    const doMiesiacaBrut = tekst(formData, "doMiesiaca").trim();

    if (!jestUuid(projektId)) return { status: "zle_dane" };
    if (!email) return { status: "zle_dane" };
    if (!imieNazwisko) return { status: "zle_dane" };
    if (!FUNKCJE.includes(funkcja)) return { status: "zle_dane" };
    if (!jestMiesiacem(odMiesiaca)) return { status: "zle_dane" };
    if (doMiesiacaBrut && !jestMiesiacem(doMiesiacaBrut)) return { status: "zle_dane" };
    if (doMiesiacaBrut && doMiesiacaBrut < odMiesiaca) return { status: "zle_dane" };

    const dane: Omit<CzlonekOkres, "id"> = {
      email,
      imieNazwisko,
      funkcja,
      pion: pionBrut ? pionBrut : null,
      odMiesiaca,
      doMiesiaca: doMiesiacaBrut ? doMiesiacaBrut : null,
    };

    const wynik = await dodajCzlonka(bramka.db, projektId, dane);
    if (!wynik.ok) return { status: wynik.blad };

    odswiezStronySm();
    return { status: "ok", id: wynik.id };
  } catch (error) {
    console.error("[sm] Błąd dodania osoby do składu", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// zakonczOkresAkcja
// ---------------------------------------------------------------------------

export type ZakonczOkresResult =
  | { status: "ok" }
  | { status: "zle_dane" | "nie_znaleziono" | "zly_zakres" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function zakonczOkresAkcja(formData: FormData): Promise<ZakonczOkresResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const czlonekId = tekst(formData, "czlonekId").trim();
    const doMiesiaca = tekst(formData, "doMiesiaca");

    if (!jestUuid(czlonekId)) return { status: "zle_dane" };
    if (!jestMiesiacem(doMiesiaca)) return { status: "zle_dane" };

    const wynik = await zakonczOkres(bramka.db, czlonekId, doMiesiaca);
    if (!wynik.ok) return { status: wynik.blad };

    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd zakończenia okresu w składzie", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// usunCzlonkaAkcja
// ---------------------------------------------------------------------------

export type UsunCzlonkaResult =
  | { status: "ok" }
  | { status: "zle_dane" | "nie_znaleziono" | "ma_oceny" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

/** Usunięcie pomyłkowego wpisu ze składu - tylko bez śladów w ocenach (repo). */
export async function usunCzlonkaAkcja(formData: FormData): Promise<UsunCzlonkaResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const czlonekId = tekst(formData, "czlonekId").trim();
    if (!jestUuid(czlonekId)) return { status: "zle_dane" };
    // „Usuń razem z ocenami” - drugi krok po świadomym potwierdzeniu.
    const zOcenami = tekst(formData, "zOcenami") === "1";

    const wynik = await usunCzlonka(bramka.db, czlonekId, { zOcenami });
    if (!wynik.ok) return { status: wynik.blad };

    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd usuwania wpisu ze składu", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// importujSkladAkcja - wielu osób naraz, wklejonych z arkusza
// ---------------------------------------------------------------------------

export type ImportSkladuResult =
  | { status: "ok"; dodane: number; bledy: { nr: number; blad: string }[] }
  | { status: "zle_dane" | "nie_znaleziono" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

/**
 * Wiersze bez błędów dodajemy po kolei przez dodajCzlonka - każdy sprawdza
 * nakładające się okresy, także z osobami dodanymi wcześniej w tej paczce.
 * Wiersze z błędami wracają z numerem, żeby poprawić je w arkuszu.
 */
export async function importujSkladAkcja(formData: FormData): Promise<ImportSkladuResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const projektId = tekst(formData, "projektId").trim();
    const wklejone = tekst(formData, "sklad");
    if (!jestUuid(projektId) || !wklejone.trim() || wklejone.length > 50_000) return { status: "zle_dane" };

    const p = await wczytajProjekt(bramka.db, projektId);
    if (!p) return { status: "nie_znaleziono" };

    const wiersze = parsujSklad(wklejone, p.startMiesiac);
    if (wiersze.length > 300) return { status: "zle_dane" };

    let dodane = 0;
    const bledy: { nr: number; blad: string }[] = [];
    for (const w of wiersze) {
      if (!w.dane) {
        bledy.push({ nr: w.nr, blad: w.blad ?? "zły wiersz" });
        continue;
      }
      const wynik = await dodajCzlonka(bramka.db, projektId, w.dane);
      if (wynik.ok) dodane += 1;
      else bledy.push({ nr: w.nr, blad: "ta osoba ma już w tym czasie okres w składzie" });
    }

    if (dodane) odswiezStronySm();
    return { status: "ok", dodane, bledy };
  } catch (error) {
    console.error("[sm] Błąd importu składu", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// usunProjektAkcja
// ---------------------------------------------------------------------------

export type UsunProjektResult =
  | { status: "ok" }
  | { status: "zle_dane" | "nie_znaleziono" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function usunProjektAkcja(formData: FormData): Promise<UsunProjektResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const projektId = tekst(formData, "projektId").trim();
    if (!jestUuid(projektId)) return { status: "zle_dane" };

    const wynik = await usunProjekt(bramka.db, projektId);
    if (!wynik.ok) return { status: wynik.blad };

    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd usuwania projektu", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// zapiszPytanieAkcja
// ---------------------------------------------------------------------------

export type ZapiszPytanieResult =
  | { status: "ok"; id: string }
  | { status: "zle_dane" | "okno_otwarte" | "zly_czlonek" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function zapiszPytanieAkcja(formData: FormData): Promise<ZapiszPytanieResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const projektId = tekst(formData, "projektId").trim();
    const idIstniejace = tekst(formData, "id").trim();
    const czlonekIdBrut = tekst(formData, "czlonekId").trim();
    const tresc = niepustaNazwa(tekst(formData, "tresc"));
    const typ = tekst(formData, "typ") as Pytanie["typ"];
    const kolejnosc = jakoLiczbaCalkowita(tekst(formData, "kolejnosc"));

    if (!jestUuid(projektId)) return { status: "zle_dane" };
    if (idIstniejace && !jestUuid(idIstniejace)) return { status: "zle_dane" };
    if (czlonekIdBrut && !jestUuid(czlonekIdBrut)) return { status: "zle_dane" };
    if (!tresc) return { status: "zle_dane" };
    if (!TYPY_PYTANIA.includes(typ)) return { status: "zle_dane" };
    if (kolejnosc === null) return { status: "zle_dane" };

    const now = await smNow();
    const wynik = await zapiszPytanie(
      bramka.db,
      projektId,
      {
        czlonekId: czlonekIdBrut ? czlonekIdBrut : null,
        tresc,
        typ,
        kolejnosc,
        ...(idIstniejace ? { id: idIstniejace } : {}),
      },
      now,
    );
    if (!wynik.ok) return { status: wynik.blad };

    odswiezStronySm();
    return { status: "ok", id: wynik.id };
  } catch (error) {
    console.error("[sm] Błąd zapisu pytania", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// usunPytanieAkcja
// ---------------------------------------------------------------------------

export type UsunPytanieResult =
  | { status: "ok" }
  | { status: "zle_dane" | "nie_udalo_sie" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function usunPytanieAkcja(formData: FormData): Promise<UsunPytanieResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const id = tekst(formData, "id").trim();
    if (!jestUuid(id)) return { status: "zle_dane" };

    const now = await smNow();
    const wynik = await usunPytanie(bramka.db, id, now);
    if (!wynik.ok) return { status: "nie_udalo_sie" };

    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd usunięcia pytania", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// przeliczMiesiacAkcja
// ---------------------------------------------------------------------------

export type PrzeliczMiesiacResult =
  | { status: "ok" }
  | { status: "zle_dane" | "okno_niezamkniete" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function przeliczMiesiacAkcja(projektId: string, m: Miesiac): Promise<PrzeliczMiesiacResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    if (!jestUuid(projektId)) return { status: "zle_dane" };
    if (typeof m !== "string" || !jestMiesiacem(m)) return { status: "zle_dane" };
    // Wyniki liczy się i zamraża dopiero po zamknięciu okna (spec, „Kalendarz”);
    // przeliczenie to korekta po zamknięciu, nie podgląd w trakcie.
    if (!(await wynikiDostepneProjektu(bramka.db, projektId, m, await smNow()))) return { status: "okno_niezamkniete" };

    await policzIZapisz(bramka.db, projektId, m, bramka.email);
    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd przeliczenia miesiąca", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// przypomnijTerazAkcja - „Przypomnij teraz” w statusie okna
// ---------------------------------------------------------------------------

export type PrzypomnijTerazResult =
  | { status: "ok"; wyslane: number; nieWyslane: number }
  | { status: "zle_dane" | "okno_zamkniete" | "brak_poczty" | "blad_poczty" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

/**
 * Jedna paczka maili do oceniających bez oddanego formularza za miesiąc
 * bieżącego okna. Tylko gdy to okno trwa i projekt w tym miesiącu trwa.
 * Bez zajmowania slotu `sm_wysylki` - ręczne przypomnienie nie blokuje
 * przypomnienia z crona 4. dnia (i odwrotnie).
 */
export async function przypomnijTerazAkcja(projektId: string): Promise<PrzypomnijTerazResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    if (!jestUuid(projektId)) return { status: "zle_dane" };
    const p = await wczytajProjekt(bramka.db, projektId);
    if (!p) return { status: "zle_dane" };

    const { miesiac, otwarte, testowa } = await oknoProjektu(bramka.db, projektId, await smNow());
    if (!otwarte || !miesiaceProjektu(p.startMiesiac, p.finalMiesiac).includes(miesiac)) {
      return { status: "okno_zamkniete" };
    }

    const mailer = mailerSm();
    if (!mailer) return { status: "brak_poczty" };

    const adresaci = await adresyPrzypomnienia(bramka.db, projektId, miesiac);
    if (adresaci.length === 0) return { status: "ok", wyslane: 0, nieWyslane: 0 };

    const maile = adresaci.map((a) => mailPrzypomnienie({ ...doMaila(a), projekt: p.nazwa, miesiac, testowa }));
    try {
      const { wyslane, bledy } = await mailer.wyslij(maile);
      if (bledy.length > 0) console.error("[sm] Część przypomnień nie wyszła", { projektId, bledy });
      return { status: "ok", wyslane, nieWyslane: maile.length - wyslane };
    } catch (error) {
      console.error("[sm] Błąd wysyłki przypomnień", { projektId, error: error instanceof Error ? error.message : String(error) });
      return { status: "blad_poczty" };
    }
  } catch (error) {
    console.error("[sm] Błąd przypomnienia", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// Runda testowa - ręczne okno ocen projektu (runda-testowa.ts)
// ---------------------------------------------------------------------------

export type RundaTestowaResult =
  | { status: "ok"; wyslane: number; nieWyslane: number; bezPoczty: boolean }
  | { status: "zle_dane" | "brak_uprawnien" | BladRundy | "blad_poczty" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

/**
 * Wspólny przebieg: projektowiec + uprawnienie do rund testowych (do końca
 * 2026 projektowiec, potem tylko superadmin) + istniejący projekt.
 */
async function bramkaRundy(projektId: string) {
  const bramka = await bramkaProjektowca();
  if (!bramka.ok) return { ok: false as const, wynik: bramka.wynik };
  const now = await smNow();
  if (!mozeRundeTestowa({ isSuperadmin: bramka.isSuperadmin }, now)) {
    return { ok: false as const, wynik: { status: "brak_uprawnien" as const } };
  }
  if (!jestUuid(projektId)) return { ok: false as const, wynik: { status: "zle_dane" as const } };
  const p = await wczytajProjekt(bramka.db, projektId);
  if (!p) return { ok: false as const, wynik: { status: "zle_dane" as const } };
  return { ok: true as const, bramka, p, now };
}

/** Wysyła maile rundy; brak poczty nie jest błędem rundy (formularze i tak działają). */
async function wyslijMaileRundy(maile: Mail[], projektId: string): Promise<RundaTestowaResult> {
  const mailer = mailerSm();
  if (!mailer || maile.length === 0) return { status: "ok", wyslane: 0, nieWyslane: maile.length, bezPoczty: !mailer };
  try {
    const { wyslane, bledy } = await mailer.wyslij(maile);
    if (bledy.length > 0) console.error("[sm] Część maili rundy testowej nie wyszła", { projektId, bledy });
    return { status: "ok", wyslane, nieWyslane: maile.length - wyslane, bezPoczty: false };
  } catch (error) {
    console.error("[sm] Błąd wysyłki maili rundy testowej", { projektId, error: error instanceof Error ? error.message : String(error) });
    return { status: "blad_poczty" };
  }
}

/** Otwiera rundę testową i wysyła maile otwarcia „[TEST]” do oceniających. */
export async function uruchomRundeTestowaAkcja(projektId: string): Promise<RundaTestowaResult> {
  try {
    const r = await bramkaRundy(projektId);
    if (!r.ok) return r.wynik;
    const start = await uruchomRunde(r.bramka.db, projektId, r.bramka.email, r.now);
    if (!start.ok) return { status: start.blad };
    odswiezStronySm();
    const adresaci = await adresyOtwarcia(r.bramka.db, projektId, start.miesiac);
    const maile = adresaci.map((a) => mailOtwarcie({ ...doMaila(a), projekt: r.p.nazwa, miesiac: start.miesiac, testowa: true }));
    return await wyslijMaileRundy(maile, projektId);
  } catch (error) {
    console.error("[sm] Błąd uruchomienia rundy testowej", { error });
    return { status: "error" };
  }
}

/** Zamyka rundę, liczy wyniki i wysyła maile z wynikami „[TEST]” (projektowiec, KG, Wice). */
export async function zamknijRundeTestowaAkcja(projektId: string): Promise<RundaTestowaResult> {
  try {
    const r = await bramkaRundy(projektId);
    if (!r.ok) return r.wynik;
    const koniec = await zamknijRunde(r.bramka.db, projektId, r.bramka.email);
    if (!koniec.ok) return { status: koniec.blad };
    odswiezStronySm();
    return await wyslijMaileRundy(await maileWynikow(r.bramka.db, r.p, koniec.miesiac, true), projektId);
  } catch (error) {
    console.error("[sm] Błąd zamknięcia rundy testowej", { error });
    return { status: "error" };
  }
}

/** Usuwa rundę razem z jej ocenami, wynikami i śladami wysyłek. */
export async function usunRundeTestowaAkcja(projektId: string): Promise<RundaTestowaResult> {
  try {
    const r = await bramkaRundy(projektId);
    if (!r.ok) return r.wynik;
    const usun = await usunRunde(r.bramka.db, projektId);
    if (!usun.ok) return { status: usun.blad };
    odswiezStronySm();
    return { status: "ok", wyslane: 0, nieWyslane: 0, bezPoczty: false };
  } catch (error) {
    console.error("[sm] Błąd usuwania rundy testowej", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// wyslijMaileTestoweAkcja - „Wyślij mi przykładowe maile” w panelu
// ---------------------------------------------------------------------------

export type MaileTestoweResult =
  | { status: "ok"; wyslane: number; nieWyslane: number }
  | { status: "brak_poczty" | "blad_poczty" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

/**
 * Trzy maile systemu (otwarcie, przypomnienie, wyniki) na przykładowym
 * projekcie - wyłącznie na adres zalogowanej osoby. Sprawdza całą drogę
 * Vercel → skrypt Google → skrzynka bez czekania na okno ocen.
 */
export async function wyslijMaileTestoweAkcja(): Promise<MaileTestoweResult> {
  try {
    const bramka = await bramkaProjektowca();
    if (!bramka.ok) return bramka.wynik;

    const mailer = mailerSm();
    if (!mailer) return { status: "brak_poczty" };

    const { miesiac } = biezaceOkno(await smNow());
    const projekt = "Projekt przykładowy";
    const test = (m: Mail): Mail => ({ ...m, temat: `[TEST] ${m.temat}` });
    // Przykładowy skład - żeby było widać listę osób do oceny tak, jak zobaczy ją zespół.
    const osoba = { do: bramka.email, projekt, miesiac, imie: bramka.imie || undefined };
    const doOceny = ["Anna Przykładowa, Koordynator", "Jan Przykładowy, Członek Zarządu, Finanse", "Ola Przykładowa, Członek Teamu, Finanse"];
    const wyniki = mailWyniki({ ...osoba, projektId: "przyklad", odbiorca: "projektowiec" });
    const maile = [
      test(mailOtwarcie({ ...osoba, doOceny })),
      test(mailPrzypomnienie({ ...osoba, doOceny })),
      // Przykładowy projekt nie istnieje - link prowadzi do listy projektów.
      { ...test(wyniki), link: pageUrl("pl", "/strefa-dzialacza/system-motywacyjny") },
    ];

    try {
      const { wyslane, bledy } = await mailer.wyslij(maile);
      if (bledy.length > 0) console.error("[sm] Część maili testowych nie wyszła", { bledy });
      return { status: "ok", wyslane, nieWyslane: maile.length - wyslane };
    } catch (error) {
      console.error("[sm] Błąd wysyłki maili testowych", { error: error instanceof Error ? error.message : String(error) });
      return { status: "blad_poczty" };
    }
  } catch (error) {
    console.error("[sm] Błąd maili testowych", { error });
    return { status: "error" };
  }
}

// ---------------------------------------------------------------------------
// zapiszMnoznikAkcja - wyłącznie superadmin
// ---------------------------------------------------------------------------

export type ZapiszMnoznikResult =
  | { status: "ok" }
  | { status: "zle_dane" }
  | { status: "unauthorized" | "forbidden" | "not_configured" | "error" };

export async function zapiszMnoznikAkcja(formData: FormData): Promise<ZapiszMnoznikResult> {
  try {
    const access = await getAccess();
    if (!access) return { status: "unauthorized" };
    if (!access.isSuperadmin) return { status: "forbidden" };

    const db = await getDb();
    if (!db) return { status: "not_configured" };

    const skala = tekst(formData, "skala") as Skala;
    const grupa = tekst(formData, "grupa") as Mnoznik["grupa"];
    const zwyklyBrut = tekst(formData, "zwykly");
    const finalowyBrut = tekst(formData, "finalowy").trim();

    if (!SKALE.includes(skala)) return { status: "zle_dane" };
    if (!(["kg", "zarzad", "team"] as const).includes(grupa)) return { status: "zle_dane" };

    const zwykly = liczbaDziesietna(zwyklyBrut);
    if (!Number.isFinite(zwykly) || !(zwykly > 0)) return { status: "zle_dane" };

    let finalowy: number | null = null;
    if (finalowyBrut) {
      finalowy = liczbaDziesietna(finalowyBrut);
      if (!Number.isFinite(finalowy) || !(finalowy > 0)) return { status: "zle_dane" };
    }

    await zapiszMnoznik(db, { skala, grupa, zwykly, finalowy });
    odswiezStronySm();
    return { status: "ok" };
  } catch (error) {
    console.error("[sm] Błąd zapisu mnożnika", { error });
    return { status: "error" };
  }
}
