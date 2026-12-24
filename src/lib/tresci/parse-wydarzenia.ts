/**
 * Zakładka „Wydarzenia” z arkusza „Treści strony” → wydarzenia Samorządu
 * na /kalendarz, w pasku pod hero i w „Najbliższym wydarzeniu” na głównej.
 *
 * Kolumny: nazwa, nazwa EN, data, koniec, sam miesiąc, godzina, miejsce, link, tag.
 * Wymagane są tylko nazwa i data. „tak” w kolumnie „sam miesiąc” = dzień nieznany. Błędny wiersz jest pomijany i opisany po ludzku -
 * patrz docs/JAK-EDYTOWAC.md. Daty z przeszłości nie są błędem: strona sama
 * pokazuje tylko nadchodzące.
 */
import { csvRecords } from "../csv";
import { porownajWydarzenia, type Wydarzenie } from "../wydarzenia";
import { parseSheetDate, type RowError } from "./parse-terminy";
import { parseSheetTime } from "./parse-dyzury";

export type SheetEvent = Wydarzenie;

export function parseWydarzenia(csv: string): { items: SheetEvent[]; errors: RowError[] } {
  const items: SheetEvent[] = [];
  const errors: RowError[] = [];

  for (const { line, values: v } of csvRecords(csv)) {
    const fail = (message: string) => errors.push({ line, message });
    const name = v.nazwa ?? "";
    if (!name) {
      fail("brak nazwy wydarzenia");
      continue;
    }
    const date = parseSheetDate(v.data ?? "");
    if (!date) {
      fail(`„${v.data || "(puste)"}” to nie jest data - wpisz np. 2026-11-20 albo 20.11.2026. Znasz tylko miesiąc? Wpisz jego pierwszy dzień i „tak” w kolumnie „sam miesiąc”`);
      continue;
    }
    const event: SheetEvent = { name, date, tag: v.tag ?? "" };
    if (v.nazwaen) event.nameEn = v.nazwaen;
    if (v.koniec) {
      const end = parseSheetDate(v.koniec);
      // Zły koniec nie ukrywa wydarzenia - pokazujemy je jako jednodniowe.
      if (!end || end < date) fail(`koniec „${v.koniec}” to nie jest data późniejsza niż początek - pokazujemy tylko pierwszy dzień`);
      else if (end > date) event.end = end;
    }
    if (/^(tak|x|true|prawda)$/i.test(v.sammiesiac ?? "")) {
      const [y, m] = (event.end ?? date).split("-").map(Number);
      event.month = true;
      event.date = `${date.slice(0, 7)}-01`;
      event.end = `${y}-${String(m).padStart(2, "0")}-${new Date(y, m, 0).getDate()}`;
    }
    if (v.godzina && !event.month) {
      const time = parseSheetTime(v.godzina);
      // Zła godzina nie ukrywa wydarzenia - pokazujemy je bez godziny.
      if (time) event.time = time;
      else fail(`„${v.godzina}” to nie jest godzina - wydarzenie pokazujemy bez niej (wpisz np. 18:00)`);
    }
    if (v.miejsce) event.place = v.miejsce;
    if (v.link) {
      if (/^https:\/\//.test(v.link)) event.href = v.link;
      else fail(`link „${v.link}” musi zaczynać się od https:// - wydarzenie pokazujemy bez linku`);
    }
    items.push(event);
  }

  items.sort(porownajWydarzenia);
  return { items, errors };
}
