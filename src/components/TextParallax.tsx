import type { ReactNode } from "react";
import Image from "next/image";
import styles from "./TextParallax.module.css";

const IMG_PADDING = 12;

/**
 * Zdjęcia idą przez `next/image`, a nie przez CSS `background-image`.
 *
 * Powód nie jest wyłącznie wydajnościowy. Tło CSS pobiera plik w oryginalnym
 * rozmiarze (te kadry mają 2400-2560 px szerokości - na telefonie 375 px to
 * było 774 KB zamiast kilkudziesięciu) i robi to **bezpośrednio z serwera
 * zewnętrznego**, więc adres IP każdego odwiedzającego trafiał do dostawcy
 * zdjęć. Przez `next/image` plik pobiera nasz serwer, przeglądarka studenta
 * łączy się tylko z nami, a obraz dostaje rozmiar i format pod konkretny ekran.
 *
 * `sizes="100vw"`, bo kadr jest pełnoekranowy.
 */

interface TextParallaxContentProps {
  imgUrl: string;
  subheading: string;
  heading: string;
  /** Podpis kadru w rogu - co jest na zdjęciu (np. nazwa projektu). */
  caption?: string;
  children: ReactNode;
}

/**
 * Przyciemnienie zdjęcia. Gradient zamiast jednolitej czerni 65-70%: ciemniej
 * tylko w poziomym pasie, w którym stoi biały napis (tam liczy się kontrast),
 * jaśniej przy krawędziach, żeby zdjęcie było widać, a nie tylko zgadywać.
 */
const SCRIM =
  "linear-gradient(180deg, rgba(5,7,12,0.32) 0%, rgba(5,7,12,0.62) 38%, rgba(5,7,12,0.62) 62%, rgba(5,7,12,0.32) 100%)";

function Caption({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <p className="pointer-events-none absolute bottom-4 left-4 z-10 m-0 rounded-md bg-[rgba(5,7,12,0.55)] px-2.5 py-1 font-mono text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-white sm:bottom-6 sm:left-6">
      {text}
    </p>
  );
}

/**
 * Zdjęcie przykleja się do ekranu i lekko maleje, a napis przejeżdża nad nim.
 * Ruch napędza samo przewijanie (CSS, `animation-timeline` w pliku .module.css),
 * więc komponent renderuje się na serwerze i nie wysyła żadnego skryptu. Przy
 * ograniczonym ruchu i w przeglądarce bez tej funkcji napis stoi na zdjęciu.
 */
export function TextParallaxContent({
  imgUrl,
  subheading,
  heading,
  caption,
  children,
}: TextParallaxContentProps) {
  return (
    <div style={{ paddingLeft: IMG_PADDING, paddingRight: IMG_PADDING }}>
      <div className={styles.scena}>
        <div className={`${styles.kadr} overflow-hidden rounded-none sm:rounded-xl`}>
          <Image src={imgUrl} alt="" aria-hidden="true" fill sizes="100vw" className="object-cover" />
          <div className={`${styles.cien} absolute inset-0`} style={{ background: SCRIM }} aria-hidden="true" />
          <Caption text={caption} />
        </div>
        <div className={`${styles.napis} flex flex-col items-center justify-center px-6 text-white`}>
          <p className="mb-3 text-center text-[0.75rem] font-medium uppercase tracking-[0.08em] text-blue-300">
            {subheading}
          </p>
          <p className="sm:max-w-[20ch] text-center font-display text-[clamp(2.5rem,6vw,5rem)] font-semibold leading-[1.05] tracking-[-0.02em]">
            {heading}
          </p>
        </div>
      </div>
      {children}
    </div>
  );
}
