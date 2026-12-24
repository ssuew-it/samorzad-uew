import { variantWidths } from "./image-widths.mjs";
import variants from "./image-variants.json";

/**
 * Manifest zdjęć z public/ - [szerokość, wysokość, skrót zawartości] każdego
 * pliku. Skrót jest w nazwie wariantu: podmienione zdjęcie ma nowy adres, więc
 * przeglądarka i CDN nie pokażą starego z pamięci (12.11.2026 miniatury RUSS
 * wisiały u odwiedzających przez dobę).
 * Generuje go scripts/build-image-variants.mjs (wraz z wariantami szerokości).
 */
export type ImageManifest = Readonly<Record<string, readonly [number, number, string]>>;

export const imageManifest = variants as unknown as ImageManifest;

/**
 * Wymiary zdjęcia z manifestu. Galerie podają je przeglądarce przed pobraniem
 * pliku (bez skakania układu), a nie trzeba ich przepisywać ręcznie.
 * Brak pliku w manifeście to literówka w ścieżce albo nieprzebudowany manifest -
 * błąd wychodzi przy budowaniu, a nie jako pusty kafel na stronie.
 */
export function imageSize(src: string, manifest: ImageManifest = imageManifest) {
  const entry = manifest[src];
  if (!entry) throw new Error(`Brak zdjęcia w manifeście: ${src} (node scripts/build-image-variants.mjs)`);
  return { width: entry[0], height: entry[1] };
}

/**
 * Najmniejszy gotowy wariant nie węższy od żądanej szerokości, a powyżej -
 * oryginał. Pliki spoza manifestu (SVG, adresy zewnętrzne) bez zmian.
 */
export function pickImage(src: string, width: number, manifest: ImageManifest = imageManifest): string {
  const entry = manifest[src];
  if (!entry) return src;
  const [original, , hash] = entry;
  const dostepne = variantWidths(original);
  // Prośba o szerokość większą od oryginału: podajemy pełny rozmiar.
  const variant = dostepne.find((w) => w >= Math.min(width, original));
  if (!variant) return src;
  return `/_img${src.replace(/\.[^./]+$/, "")}.${hash}.${variant}.webp`;
}
