/**
 * Załącznik dokumentu z arkusza (uchwały RUSS i SKW, zarządzenia). Kolumny
 * „załączniki” i „załączniki EN” - opis w docs/JAK-EDYTOWAC.md.
 *
 * `n` to pozycja w komórce, więc pominięty zły link nie przesuwa numeracji
 * pozostałych. `hrefEn` - tłumaczenie z tej samej linii kolumny „załączniki EN”.
 */
export interface Zalacznik {
  n: number;
  href: string;
  hrefEn?: string;
}
