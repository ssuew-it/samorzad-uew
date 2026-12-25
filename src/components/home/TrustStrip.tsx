"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { Pause, Play } from "../ikony";
import { partners } from "@/lib/partners";
import styles from "./TrustStrip.module.css";

/**
 * Pas „Zaufali nam” na stronie głównej - ciche potwierdzenie wiarygodności.
 * Bez linku do pełnej listy (decyzja z 1.11.2026): sam nagłówek wystarcza.
 *
 * Trzy rzeczy, których zwykła karuzela logotypów nie ma, a powinna:
 * - PRZYCISK PAUZY. Ruch trwający dłużej niż 5 s obok innej treści trzeba
 *   móc zatrzymać (WCAG 2.2.2) - z klawiatury i na telefonie, nie tylko
 *   najechaniem myszą.
 * - LISTA NAZW dla czytników ekranu. Przesuwający się pas jest dla nich
 *   ukryty (powtarza się dwa razy), więc nazwy dostają osobną, zwykłą listę.
 * - BEZ SZWU. Dwie identyczne grupy, każda z odstępem na końcu, przesuwane
 *   o dokładnie połowę - pętla nie przeskakuje o pół odstępu.
 * - LOGOTYPY PRZED WJAZDEM. Leniwe obrazki w przesuwanym pasie pobierają się
 *   dopiero, gdy wjadą w kadr, i pas się wtedy zacina. Dlatego całość (ok. 180 KB)
 *   pobieramy w tle od pierwszego przewinięcia strony - przy szybkim zjechaniu
 *   na dół kafelki były jeszcze puste.
 *
 * Partner bez pliku z logo dostaje kafelek z nazwą, tak jak na /partnerzy.
 */
export function TrustStrip() {
  const t = useTranslations("trustStrip");
  const [paused, setPaused] = useState(false);
  const [blisko, setBlisko] = useState(false);
  const [pobierz, setPobierz] = useState(false);
  const pas = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = pas.current;
    if (!el) return;
    const obserwator = new IntersectionObserver(
      ([wpis]) => {
        setBlisko(wpis.isIntersecting);
        if (wpis.isIntersecting) setPobierz(true);
      },
      { rootMargin: "1600px 0px" },
    );
    obserwator.observe(el);
    const poPrzewinieciu = () => setPobierz(true);
    window.addEventListener("scroll", poPrzewinieciu, { once: true, passive: true });
    return () => {
      obserwator.disconnect();
      window.removeEventListener("scroll", poPrzewinieciu);
    };
  }, []);

  if (partners.length === 0) return null;

  const group = (hidden: boolean) => (
    <ul className={styles.group} aria-hidden={hidden || undefined}>
      {partners.map((p) => (
        <li key={p.name} className={styles.tile}>
          {p.logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.logo} alt="" width={160} height={44} loading={pobierz ? "eager" : "lazy"} fetchPriority="low" decoding="async" className={styles.logo} />
          ) : (
            <span className={styles.nazwa}>{p.name}</span>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <section className={styles.strip} aria-labelledby="trust-strip-title">
      <div className={styles.head}>
        <h2 id="trust-strip-title" className={styles.title}>
          {t("title")}
        </h2>
        <div className={styles.actions}>
          <button
            type="button"
            className={styles.pause}
            aria-pressed={paused}
            onClick={() => setPaused((v) => !v)}
          >
            {paused ? <Play size={14} aria-hidden="true" /> : <Pause size={14} aria-hidden="true" />}
            <span>{paused ? t("play") : t("pause")}</span>
          </button>
        </div>
      </div>

      {/* Nazwy dla czytników ekranu - pas niżej jest dla nich ukryty. */}
      <ul className="sr-only">
        {partners.map((p) => (
          <li key={p.name}>{p.name}</li>
        ))}
      </ul>

      <div ref={pas} className={styles.viewport} aria-hidden="true">
        <div className={styles.track} data-paused={paused ? "true" : undefined} data-blisko={blisko || undefined}>
          {group(false)}
          {group(true)}
        </div>
      </div>
    </section>
  );
}
