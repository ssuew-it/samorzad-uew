"use client";

import { useEffect, useState } from "react";

/**
 * Trzyma element w drzewie jeszcze przez `ms` po zamknięciu, żeby zdążyła
 * zagrać animacja wyjścia z CSS (klasa `.ruch` w globals.css).
 *
 * Zastępuje AnimatePresence w menu i układzie strony: te komponenty są na
 * każdej podstronie, więc nie mogą wciągać całej biblioteki animacji.
 */
export function useObecnosc(open: boolean, ms: number): boolean {
  const [obecny, setObecny] = useState(open);
  if (open && !obecny) setObecny(true);
  useEffect(() => {
    if (open || !obecny) return;
    const id = setTimeout(() => setObecny(false), ms);
    return () => clearTimeout(id);
  }, [open, obecny, ms]);
  return open || obecny;
}
