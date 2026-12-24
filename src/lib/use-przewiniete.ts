"use client";

import { useSyncExternalStore } from "react";

const subscribe = (onChange: () => void) => {
  window.addEventListener("scroll", onChange, { passive: true });
  return () => window.removeEventListener("scroll", onChange);
};

/** Czy strona jest przewinięta o więcej niż `px`. Renderuje tylko przy przekroczeniu progu. */
export function usePrzewiniete(px: number): boolean {
  return useSyncExternalStore(subscribe, () => window.scrollY > px, () => false);
}
