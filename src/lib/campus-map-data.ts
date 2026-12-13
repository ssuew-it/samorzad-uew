/**
 * Dane planu kampusu tylko dla serwera: geometria (scripts/build-campus-map.mjs,
 * OpenStreetMap) i dostępność budynków (scripts/import-campus-access.mjs,
 * deklaracja dostępności Uczelni). Strona przekazuje do mapy w przeglądarce
 * tylko to, czego mapa potrzebuje - tło planu jest renderowane na serwerze.
 */
import "server-only";
import geometry from "./campus-map.generated.json";
import access from "./campus-access.generated.json";
import { CAMPUS_BUILDINGS_LIST } from "./campus-buildings";

export type AccessSection = "entrance" | "inside" | "rooms" | "toilets" | "stairs" | "service" | "extras" | "parking";
export type BuildingAccess = {
  address: string;
  summary: string;
  sections: Partial<Record<AccessSection, string[]>>;
  /** Data poprawki Samorządu (RRRR-MM-DD) - opis różni się od deklaracji Uczelni. */
  updated?: string;
};
export type BuildingShape = { d: string; label: [number, number]; geo: [number, number]; node: number; entrances?: [number, number][] };
export type PoiKind = "aed" | "entrance" | "bike" | "bikeRental" | "parcel" | "atm" | "food";
export type Poi = { kind: PoiKind; at: [number, number]; name?: string; main?: boolean };
export type TransitStop = { name: string; at: [number, number]; lat: number; lon: number; tram: string[]; bus: string[]; node: number };

export const CAMPUS_GEOMETRY = geometry;
const ACCESS = access as { source: string; fetchedAt: string; buildings: Record<string, BuildingAccess> };

/** Usuwa z sekcji zdania zawierające którykolwiek z fragmentów. */
const bez = (lines: string[] | undefined, ...fragments: string[]) => (lines ?? []).filter((l) => !fragments.some((f) => l.includes(f)));

/**
 * Poprawki Samorządu do deklaracji dostępności Uczelni. Plik z importu
 * (campus-access.generated.json) zostaje wierną kopią uew.pl - poprawki
 * nakładamy tutaj, więc ponowny import ich nie zmaże. Poprawiony budynek
 * dostaje `updated`, a mapa mówi wtedy, że opis zaktualizował Samorząd.
 *
 * 13.12.2026 (Mikołaj Radliński): budynek J jest całkowicie wyłączony z użytku,
 * więc znikają odesłania do jego portierni i pętli indukcyjnej (L, BB, BF);
 * w L nie ma punktu MIGAM, a parking jest płatny.
 */
const UPDATED = "2026-12-13";
const POPRAWKI: Record<string, (b: BuildingAccess) => BuildingAccess> = {
  J: (b) => ({ ...b, summary: "Budynek J jest obecnie całkowicie wyłączony z użytku.", sections: {} }),
  L: (b) => ({
    ...b,
    sections: {
      ...b.sections,
      service: bez(b.sections.service, "budynku J"),
      extras: bez(b.sections.extras, "budynku J", "MIGAM"),
      parking: [...bez(b.sections.parking, "Parkowanie jest bezpłatne"), "Parking jest płatny."],
    },
  }),
  BB: (b) => ({ ...b, sections: { ...b.sections, extras: bez(b.sections.extras, "budynku J") } }),
  BF: (b) => ({ ...b, sections: { ...b.sections, service: bez(b.sections.service, "budynku J"), extras: bez(b.sections.extras, "budynku J") } }),
};

/** Deklaracja Uczelni z naszymi poprawkami. Puste sekcje znikają z opisu. */
export const ACCESS_BUILDINGS: Record<string, BuildingAccess> = Object.fromEntries(
  Object.entries(ACCESS.buildings).map(([code, b]) => [code, POPRAWKI[code] ? { ...POPRAWKI[code](b), updated: UPDATED } : b]),
);

/** Wszystko, czego potrzebuje interaktywna warstwa mapy - bez tła. */
export function campusMapProps() {
  const shapes = geometry.buildings as unknown as Record<string, BuildingShape>;
  const addresses = Object.fromEntries(
    CAMPUS_BUILDINGS_LIST.map((b) => [b.code, b.address ?? ACCESS_BUILDINGS[b.code]?.address ?? null]),
  );
  return {
    viewBox: geometry.viewBox as unknown as [number, number, number, number],
    shapes,
    stops: geometry.stops as unknown as TransitStop[],
    pois: geometry.pois as unknown as Poi[],
    proj: geometry.proj,
    generatedAt: geometry.generatedAt,
    access: ACCESS_BUILDINGS,
    accessDate: ACCESS.fetchedAt,
    addresses,
  };
}

export type CampusMapProps = ReturnType<typeof campusMapProps>;
