import type { Osoba } from "./sklady";

/**
 * Telefon do spraw współpracy, potwierdzony przez Samorząd. Reszta danych
 * (nazwisko, funkcja, e-mail, zdjęcie) pochodzi z zakładki „Składy” -
 * patrz getKontaktWspolpracy w src/lib/tresci.
 */
export const partnershipContact = { name: "Zuzanna Bąk", phone: "791 876 121" } as const;

export type KontaktWspolpracy = Osoba & { email: string; phone?: string };

/**
 * Oferta współpracy w PDF (scripts/build-oferta.mjs). UKRYTA od 2.11.2026 -
 * Samorząd chce ją jeszcze dopracować. Pliki leżą w docs/oferta (poza
 * public/, więc nikt ich nie pobierze ze strony). Publikacja: przenieś oba
 * PDF-y do public/dokumenty, wpisz rozmiary niżej i ustaw `published: true`.
 */
export const partnershipOffer = {
  published: false,
  pl: { href: "/dokumenty/oferta-wspolpracy-ssuew-pl.pdf", bytes: 3142079 },
  en: { href: "/dokumenty/oferta-wspolpracy-ssuew-en.pdf", bytes: 3050662 },
} as const;
