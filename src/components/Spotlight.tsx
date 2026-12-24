"use client";

import { useEffect, useRef } from "react";

interface SpotlightProps {
  /** Średnica poświaty w px. */
  size?: number;
}

/**
 * Poświata, która płynie za kursorem po elemencie nadrzędnym. Skrypt podaje
 * tylko położenie, opóźnienie za kursorem robi `transition`. Ozdoba: nie działa
 * na dotyku (brak najechania) ani przy ograniczeniu ruchu - wtedy w ogóle jej
 * nie ma w układzie. Rodzic musi mieć `relative overflow-hidden`.
 */
export function Spotlight({ size = 420 }: SpotlightProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    const pole = el?.parentElement;
    if (!el || !pole) return;
    if (!window.matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) return;
    const ruch = (e: MouseEvent) => {
      const r = pole.getBoundingClientRect();
      el.style.transform = `translate(${e.clientX - r.left - size / 2}px, ${e.clientY - r.top - size / 2}px)`;
    };
    const wejscie = () => (el.style.opacity = "1");
    const wyjscie = () => (el.style.opacity = "0");
    pole.addEventListener("mousemove", ruch);
    pole.addEventListener("mouseenter", wejscie);
    pole.addEventListener("mouseleave", wyjscie);
    return () => {
      pole.removeEventListener("mousemove", ruch);
      pole.removeEventListener("mouseenter", wejscie);
      pole.removeEventListener("mouseleave", wyjscie);
    };
  }, [size]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      className="pointer-events-none absolute hidden [@media(hover:hover)_and_(prefers-reduced-motion:no-preference)]:block left-0 top-0 z-0 rounded-full opacity-0 blur-3xl transition-[opacity,transform] duration-300 ease-out"
      style={{
        width: size,
        height: size,
        background:
          "radial-gradient(circle at center, color-mix(in srgb, var(--accent) 24%, transparent), transparent 70%)",
      }}
    />
  );
}
