/**
 * Szerokości wariantów zdjęć - JEDNA lista dla trzech miejsc:
 * next.config.ts (srcset next/image), scripts/build-image-variants.mjs
 * (które pliki powstają) i src/lib/image-loader.ts (który plik podać).
 * Gdyby się rozjechały, przeglądarka prosiłaby o nieistniejące pliki.
 *
 * Plik .mjs, bo czyta go także skrypt w czystym Node przed kompilacją.
 */

/** Małe stałe kadry: portrety na wizytówkach, logotypy, miniatury. */
export const IMAGE_SIZES = [128, 256, 384];

/** Szerokości ekranów - kadry `fill` i pełnej szerokości. */
/**
 * 1220: telefony z ekranem 390-402 px i gęstością 3 oraz Piksele proszą o
 * 1081-1206 px. Bez tej szerokości dostawały 1600, czyli prawie dwa razy za dużo.
 */
export const DEVICE_SIZES = [640, 828, 1080, 1220, 1600, 2048];

export const VARIANT_WIDTHS = [...IMAGE_SIZES, ...DEVICE_SIZES];

/**
 * Szerokości, w których powstaje dane zdjęcie: wszystkie mniejsze od oryginału
 * oraz sama szerokość oryginału. Bez tej ostatniej telefon proszący o pełny
 * rozmiar dostawał oryginał z public/, czyli bez wersji AVIF. Oryginały węższe
 * niż 384 px (miniatury, logotypy) zostają, jakie są - ważą po kilka KB.
 *
 * @param {number} original
 * @returns {number[]}
 */
export function variantWidths(original) {
  const mniejsze = VARIANT_WIDTHS.filter((w) => w < original);
  const najszerszy = VARIANT_WIDTHS[VARIANT_WIDTHS.length - 1];
  return original >= 384 && original <= najszerszy ? [...mniejsze, original] : mniejsze;
}
