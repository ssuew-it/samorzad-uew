"use client";

import { LazyMotion, MotionConfig } from "motion/react";

/**
 * Biblioteka animacji (motion) dla stron i okienek, które jej używają.
 *
 * Nie siedzi w układzie strony: menu, nagłówki i większość podstron animują się
 * samym CSS-em (`.wejscie`, `.reveal`, `Zmiana`) i nie pobierają jej wcale.
 * Stronom, które używają `m.*`, dokłada ją withRuch (src/i18n), a okienka z układu (wyszukiwarka, asystent, ocena
 * strony) opakowują się same.
 *
 * Funkcje animacji doczytują się po starcie strony. Komponenty używają lekkiego
 * `m.*` zamiast `motion.*` - `strict` zgłosi błąd, gdyby ktoś dopisał `motion.*`,
 * który znowu wciągnąłby całą bibliotekę (ok. 30 KB) do paczki startowej.
 */
export const loadFeatures = () => import("@/lib/motion-features").then((mod) => mod.default);

export function RuchProvider({ children }: { children: React.ReactNode }) {
  return (
    <LazyMotion features={loadFeatures} strict>
      {/* reducedMotion="user": przy włączonym ograniczeniu ruchu motion pomija
          animacje przesunięć i skali. Komponenty i tak pytają useReducedMotion,
          ale ten zwraca „nie” w czasie hydratacji - bez tej bariery nagłówki
          (PageHero, StrefaHero) zdążały wjechać (audyt antislop nr 001, pkt 7). */}
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </LazyMotion>
  );
}
