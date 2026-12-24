/**
 * Zakładka „Składy” z arkusza „Treści strony” → Zarząd, RUSS, Komisja
 * Rewizyjna i SKW na wszystkich podstronach.
 *
 * Kolumny: organ, imię i nazwisko, funkcja, funkcja EN, e-mail. Kolejność
 * wierszy = kolejność na stronie. Błędny wiersz jest pomijany i opisany po
 * ludzku - patrz docs/JAK-EDYTOWAC.md.
 */
import { csvRecords, normalizeHeader as key } from "../csv";
import { imageManifest, type ImageManifest } from "../image-manifest";
import type { Obszar, Organ, OsobaWOrganie } from "../sklady";
import type { RowError } from "./parse-terminy";

function organ(v: string): Organ | null {
  const k = key(v);
  if (k.startsWith("wiceprzewodnicz")) return "wice";
  if (k.startsWith("przewodnicz")) return "przewodniczacy";
  if (k.startsWith("zarzad")) return "zarzad";
  if (k === "russ" || k.startsWith("radauczelniana")) return "russ";
  if (k === "kr" || k.startsWith("komisjarewizyjna")) return "kr";
  if (k === "skw" || k.startsWith("studenckakomisjawyborcza")) return "skw";
  return null;
}

/** Obszar z nazwy funkcji - dzięki temu arkusz nie potrzebuje kolumny technicznej. */
const OBSZARY: [RegExp, Obszar][] = [
  [/projekt/, "projects"],
  [/publicrelations|dspr$/, "pr"],
  [/humanresources|dshr$|zasobowludzkich/, "hr"],
  [/dydakty/, "teaching"],
  [/fili/, "branch"],
  [/zewnetrzn/, "external"],
];

/** „Zuzanna Bąk” → „zuzanna-bak”, jak nazwy plików w public/photos. */
const plik = (name: string) => name.trim().split(/[\s-]+/).map(key).filter(Boolean).join("-");

/**
 * Portret po nazwisku: public/photos/<folder>/<imie-nazwisko>.webp. RUSS ma
 * osobne kadry twarzy (*-twarz.webp) pod okrągłe miniatury.
 */
export function portret(name: string, o: Organ, manifest: ImageManifest = imageManifest): string | undefined {
  const p = plik(name);
  const kandydaci = o === "russ" ? [`russ/${p}-twarz`] : ["zarzad", "filia", "kr", "skw", "russ"].map((f) => `${f}/${p}`);
  return kandydaci.map((k) => `/photos/${k}.webp`).find((src) => src in manifest);
}

export function parseSklady(csv: string): { items: OsobaWOrganie[]; errors: RowError[] } {
  const items: OsobaWOrganie[] = [];
  const errors: RowError[] = [];

  for (const { line, values: v } of csvRecords(csv)) {
    const fail = (message: string) => errors.push({ line, message });
    const o = organ(v.organ ?? "");
    if (!o) {
      fail(`nie znam organu „${v.organ || "(puste)"}” - wpisz: Przewodniczący, Wiceprzewodniczący, Zarząd, RUSS, KR albo SKW`);
      continue;
    }
    const name = (v.imieinazwisko ?? "").replace(/\s+/g, " ").trim();
    if (!name) {
      fail("brak imienia i nazwiska");
      continue;
    }
    const pl = v.funkcja ?? "";
    if (!pl && o !== "russ") {
      fail(`${name}: brak funkcji - wpisz np. „Członkini Zarządu ds. Promocji”`);
      continue;
    }
    if (o === "przewodniczacy" && items.some((x) => x.organ === o)) {
      fail(`${name}: Przewodniczący jest już w arkuszu wyżej - strona pokazuje tylko pierwszy wiersz`);
      continue;
    }
    if (items.some((x) => x.organ === o && x.name === name)) {
      fail(`${name}: ta osoba jest już w tym organie`);
      continue;
    }
    const osoba: OsobaWOrganie = { organ: o, name, role: { pl, en: v.funkcjaen || pl } };
    if (v.email) {
      if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.email)) osoba.email = v.email;
      else fail(`${name}: „${v.email}” to nie jest adres e-mail - osobę pokazujemy bez niego`);
    }
    const photo = portret(name, o);
    if (photo) osoba.photo = photo;
    const area = o === "wice" || o === "zarzad" ? OBSZARY.find(([re]) => re.test(key(pl)))?.[1] : undefined;
    if (area) osoba.area = area;
    items.push(osoba);
  }

  return { items, errors };
}
