"use client";

import { useState, type ComponentProps } from "react";
import { Link } from "@/i18n/navigation";

/**
 * Odnośnik, który pobiera podstronę na zapas dopiero przy zamiarze wejścia:
 * najechaniu, dotknięciu albo fokusie.
 *
 * Zwykły Link robi to, gdy tylko pojawi się na ekranie. W stopce jest ich
 * kilkanaście naraz, więc telefon pobierał i uruchamiał kod kilkunastu podstron
 * w chwili dojazdu do końca strony i przewijanie się zacinało (24.12.2026).
 */
export function LinkNaZadanie(props: Omit<ComponentProps<typeof Link>, "prefetch">) {
  const [zamiar, setZamiar] = useState(false);
  const pobierz = () => setZamiar(true);
  return (
    <Link {...props} prefetch={zamiar ? null : false} onMouseEnter={pobierz} onTouchStart={pobierz} onFocus={pobierz} />
  );
}
