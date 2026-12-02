/**
 * Osoba kontaktowa w Deklaracji dostępności. Superadmin zmienia ją w Strefie
 * Działacza (/strefa-dzialacza/deklaracja), a strona czyta z magazynu Global
 * Config (deklaracja-kontakt-store.ts). Ustawa wymaga imienia i nazwiska,
 * adresu e-mail i numeru telefonu.
 *
 * Bez "server-only": typ, wartości domyślne i walidację używa też formularz.
 */
export interface KontaktDostepnosci {
  name: string;
  /** Funkcja w Samorządzie. `en` puste = jak po polsku. */
  role: { pl: string; en: string };
  email: string;
  /** Jak ma się wyświetlać, np. „+48 514 174 791”. */
  phone: string;
}

/** Stan z 2.12.2026 - pokazywany, dopóki w magazynie nie ma zapisu. */
export const KONTAKT_DOMYSLNY: KontaktDostepnosci = {
  name: "Mikołaj Radliński",
  role: { pl: "Wiceprzewodniczący ds. Strategii i Działań Operacyjnych", en: "Vice-chair for Strategy and Operations" },
  email: "mikolaj.radlinski@samorzad.ue.wroc.pl",
  phone: "+48 514 174 791",
};

export type BladKontaktu = "name" | "role" | "email" | "phone";

const MAX = 120;

const tekst = (v: unknown): string => (typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "");

/**
 * Sprawdza i porządkuje dane z formularza albo z magazynu. Dane przychodzą
 * z sieci (akcja serwera) albo z JSON-a w magazynie, więc typy TS niczego tu
 * nie gwarantują. Telefon: cyfry, spacje, „+”, „-” i nawiasy, 9-15 cyfr.
 */
export function sprawdzKontakt(raw: unknown): { ok: true; kontakt: KontaktDostepnosci } | { ok: false; pole: BladKontaktu } {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const role = (r.role && typeof r.role === "object" ? r.role : {}) as Record<string, unknown>;
  const name = tekst(r.name);
  const rolePl = tekst(role.pl);
  const roleEn = tekst(role.en);
  const email = tekst(r.email).toLowerCase();
  const phone = tekst(r.phone);

  if (name.length < 3 || name.length > MAX) return { ok: false, pole: "name" };
  if (rolePl.length < 3 || rolePl.length > MAX || roleEn.length > MAX) return { ok: false, pole: "role" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > MAX) return { ok: false, pole: "email" };
  const cyfry = phone.replace(/\D/g, "").length;
  if (!/^[+\d][\d\s()-]*$/.test(phone) || cyfry < 9 || cyfry > 15) return { ok: false, pole: "phone" };

  return { ok: true, kontakt: { name, role: { pl: rolePl, en: roleEn }, email, phone } };
}

/** Adres `tel:` z wyświetlanego numeru: same cyfry i „+”. */
export const telHref = (phone: string) => `tel:${phone.replace(/[^\d+]/g, "")}`;
