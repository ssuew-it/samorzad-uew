/**
 * Kolumny „załączniki” i „załączniki EN” - wspólne dla uchwał i zarządzeń.
 *
 * „załączniki”: link w każdej linii komórki (Alt+Enter) albo po spacji, w
 * kolejności numeracji. „załączniki EN”: tłumaczenia linia w linię, „-” albo
 * pusta linia = brak tłumaczenia tego załącznika. Zły link znika sam, a
 * dokument zostaje - opis błędu trafia do podglądu „Treści strony”.
 */
import type { Zalacznik } from "../zalaczniki";

const goodUrl = (v: string) => /^https?:\/\/\S+$/.test(v) && !v.includes("…");

export function parseZalaczniki(v: Record<string, string>, fail: (message: string) => void): Zalacznik[] {
  // Adres nie ma spacji, więc linki można rozdzielić nową linią albo spacją.
  const links = (v.zalaczniki ?? "").split(/\s+/).filter(Boolean);
  // Tłumaczenia idą linia w linię, więc liczą się też puste linie i „-”.
  const linksEn = (v.zalacznikien ?? "").split(/\r?\n/).map((s) => s.trim());
  if (linksEn.slice(links.length).some((s) => s && s !== "-")) {
    fail("„załączniki EN” mają więcej linii niż „załączniki” - tłumaczenie bez polskiego załącznika pomijamy");
  }

  const out: Zalacznik[] = [];
  for (const [i, a] of links.entries()) {
    const n = i + 1;
    if (!goodUrl(a)) {
      fail(`załącznik nr ${n} musi być pełnym adresem (https://…), a jest „${a}” - pomijamy go`);
      continue;
    }
    const en = linksEn[i] ?? "";
    const hasEn = en !== "" && en !== "-";
    if (hasEn && !goodUrl(en)) {
      fail(`tłumaczenie załącznika nr ${n} musi być pełnym adresem (https://…), a jest „${en}” - pomijamy wersję angielską`);
    }
    out.push({ n, href: a, ...(hasEn && goodUrl(en) ? { hrefEn: en } : {}) });
  }
  return out;
}
