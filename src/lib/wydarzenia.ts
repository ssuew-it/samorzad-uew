/**
 * Wspólne zasady dla wydarzeń z zakładki „Wydarzenia” - używane na Kalendarzu,
 * w pasku pod hero i w „Najbliższym wydarzeniu” na stronie głównej.
 */
export interface Wydarzenie {
  name: string;
  nameEn?: string;
  /** RRRR-MM-DD */
  date: string;
  /** Ostatni dzień wydarzenia kilkudniowego (RRRR-MM-DD). */
  end?: string;
  /** Znamy tylko miesiąc: `date` to jego pierwszy dzień, `end` ostatni. */
  month?: true;
  /** GG:MM */
  time?: string;
  place?: string;
  href?: string;
  /** Kto organizuje, np. „Samorząd”, „Uczelnia”, „BIT”. */
  tag: string;
}

export const TAG_SAMORZAD = "Samorząd";

const TAGI_EN: Record<string, string> = { [TAG_SAMORZAD]: "Student Government", Uczelnia: "University" };

export const nazwaWydarzenia = (e: Pick<Wydarzenie, "name" | "nameEn">, locale: string) =>
  (locale === "en" && e.nameEn) || e.name;

export const tagWydarzenia = (tag: string, locale: string) => (locale === "en" && TAGI_EN[tag]) || tag;

/** Dzisiejsza data z zegara przeglądarki jako RRRR-MM-DD. */
export function dzisiaj(d: Date = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** Kolejność na liście. Wydarzenia bez znanego dnia stoją na końcu swojego miesiąca. */
export const porownajWydarzenia = (a: Wydarzenie, b: Wydarzenie) => klucz(a).localeCompare(klucz(b));
const klucz = (e: Wydarzenie) => (e.month ? `${e.date.slice(0, 7)}-99` : e.date + (e.time ?? ""));

/** Trwające i przyszłe, od najwcześniejszego. Wydarzenie zostaje na liście do końca ostatniego dnia. */
export function nadchodzace<T extends Wydarzenie>(lista: T[], dzis: string = dzisiaj()): T[] {
  return lista
    .filter((e) => (e.end ?? e.date) >= dzis)
    .sort(porownajWydarzenia);
}

/**
 * Wydarzenie na stronę główną: najbliższe z tagiem „Samorząd”, a gdy takiego
 * nie ma - najbliższe w ogóle. Bez wydarzeń, przy których znamy tylko miesiąc:
 * odliczanie dni byłoby zgadywaniem. `days` = 0, gdy jest dziś albo właśnie trwa.
 */
export function naGlowna<T extends Wydarzenie>(lista: T[], dzis: string = dzisiaj()): { event: T; days: number } | null {
  const przyszle = nadchodzace(lista, dzis).filter((e) => !e.month);
  const event = przyszle.find((e) => e.tag === TAG_SAMORZAD) ?? przyszle[0];
  if (!event) return null;
  const days = Math.round((Date.parse(`${event.date}T00:00:00Z`) - Date.parse(`${dzis}T00:00:00Z`)) / 86_400_000);
  return { event, days: Math.max(0, days) };
}

/** „9 kwietnia 2027”, „3-6 lutego 2027”, „30 sierpnia - 5 września 2027”, a bez znanego dnia „maj 2027”. */
export function zakresDat(e: Pick<Wydarzenie, "date" | "end" | "month">, locale: string): string {
  const [y1, m1, d1] = e.date.split("-").map(Number);
  const fmt = (iso: string, opt: Intl.DateTimeFormatOptions) =>
    new Date(`${iso}T12:00:00`).toLocaleDateString(locale === "en" ? "en-GB" : "pl-PL", opt);
  if (e.month) {
    const koniec = fmt(e.end ?? e.date, { month: "long", year: "numeric" });
    if ((e.end ?? e.date).slice(0, 7) === e.date.slice(0, 7)) return koniec;
    return `${fmt(e.date, { month: "long", ...(e.end?.startsWith(e.date.slice(0, 4)) ? {} : { year: "numeric" }) })} - ${koniec}`;
  }
  const full = { day: "numeric", month: "long", year: "numeric" } as const;
  if (!e.end) return fmt(e.date, full);
  const [y2, m2] = e.end.split("-").map(Number);
  if (y1 === y2 && m1 === m2) return `${d1}-${fmt(e.end, full)}`;
  return `${fmt(e.date, y1 === y2 ? { day: "numeric", month: "long" } : full)} - ${fmt(e.end, full)}`;
}
