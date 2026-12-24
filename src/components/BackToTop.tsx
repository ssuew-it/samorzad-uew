"use client";

import { useTranslations } from "next-intl";
import { useObecnosc } from "@/lib/use-obecnosc";
import { usePrzewiniete } from "@/lib/use-przewiniete";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { ArrowUp } from "./ikony";

/**
 * „Do góry" - pojawia się po przewinięciu, skraca drogę powrotu na długich
 * podstronach (wayfinding, efekt Zeigarnik). Reduced-motion: skok bez animacji.
 */
export function BackToTop() {
  const show = usePrzewiniete(600);
  const obecny = useObecnosc(show, 200);
  const reduce = useReducedMotion();
  const t = useTranslations("ui.aria");

  if (!obecny) return null;
  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: reduce ? "auto" : "smooth" })}
      aria-label={t("backToTop")}
      data-ruch={show ? "wejscie" : "wyjscie"}
      style={{ "--ruch-z": "translateY(10px) scale(0.8)" } as React.CSSProperties}
      // Nad dymkiem asystenta (bottom-6, wys. 56 px) - inaczej oba przyciski
      // siedziałyby w tym samym rogu jeden na drugim.
      className="ruch fixed bottom-[5.5rem] right-6 z-40 flex h-12 w-12 items-center justify-center rounded-full border border-border-soft bg-bg-surface text-ink-primary shadow-lg shadow-black/10 transition-[color,border-color,translate] duration-200 hover:border-accent hover:text-accent motion-safe:hover:-translate-y-[3px]"
    >
      <ArrowUp size={20} aria-hidden="true" />
    </button>
  );
}
