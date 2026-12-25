"use client";

import { useEffect, useRef } from "react";

/**
 * Oznacza element nadrzędny `data-poza`, gdy jest poza ekranem - CSS zatrzymuje
 * wtedy jego ruch, żeby nie obciążał przewijania dalszej części strony. Zapas
 * 200 px sprawia, że ruch wraca, zanim ktokolwiek zobaczy element.
 */
export function PauzaPozaEkranem() {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current?.parentElement;
    if (!el) return;
    const obserwator = new IntersectionObserver(
      ([wpis]) => el.toggleAttribute("data-poza", !wpis.isIntersecting),
      { rootMargin: "200px 0px" },
    );
    obserwator.observe(el);
    return () => obserwator.disconnect();
  }, []);
  return <span ref={ref} hidden />;
}
