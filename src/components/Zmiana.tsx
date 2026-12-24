"use client";

import { useEffect, useState, type CSSProperties, type ElementType, type HTMLAttributes, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";

interface Props extends HTMLAttributes<HTMLElement> {
  /** Co jest pokazane. Zmiana klucza: stara treść gaśnie, potem wjeżdża nowa. */
  klucz: string;
  as?: ElementType;
  /** Skąd wjeżdża nowa treść i dokąd odchodzi stara (wartości `transform`). */
  z?: string;
  do?: string;
  children: ReactNode;
}

const WYJSCIE_MS = 160;

/**
 * Podmiana treści panelu z animacją w samym CSS (klasa `.ruch` w globals.css).
 *
 * Robi to, co AnimatePresence mode="wait" z biblioteki motion, ale nie dokłada
 * jej ok. 40 KB do każdej podstrony z wyborem tematu. Pierwsze wyświetlenie jest
 * bez animacji, a przy ograniczeniu ruchu treść podmienia się od razu.
 */
export function Zmiana({ klucz, as: Znacznik = "div", z = "translateX(14px)", do: dokad = "translateX(-8px)", className, style, children, ...reszta }: Props) {
  const reduce = useReducedMotion();
  const [widoczny, setWidoczny] = useState(klucz);
  const [zmian, setZmian] = useState(0);
  // Ostatnia treść widocznego klucza - gaśnie właśnie ona, a nie już nowa.
  const [stara, setStara] = useState(children);
  const gasnie = !reduce && widoczny !== klucz;

  if (reduce && widoczny !== klucz) setWidoczny(klucz);
  if (!gasnie && stara !== children) setStara(children);

  useEffect(() => {
    if (!gasnie) return;
    const id = setTimeout(() => {
      setWidoczny(klucz);
      setZmian((n) => n + 1);
    }, WYJSCIE_MS);
    return () => clearTimeout(id);
  }, [gasnie, klucz]);

  return (
    <Znacznik
      key={widoczny}
      {...reszta}
      className={`ruch ${className ?? ""}`}
      data-ruch={gasnie ? "wyjscie" : zmian > 0 ? "wejscie" : undefined}
      style={{ ...style, "--ruch-z": gasnie ? dokad : z, "--ruch-czas": gasnie ? `${WYJSCIE_MS}ms` : "400ms" } as CSSProperties}
    >
      {gasnie ? stara : children}
    </Znacznik>
  );
}
