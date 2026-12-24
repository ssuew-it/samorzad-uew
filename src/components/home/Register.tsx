"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { useTranslations } from "next-intl";
import { ArrowRight } from "../ikony";
import { LinkNaZadanie } from "../LinkNaZadanie";
import styles from "./Register.module.css";

/**
 * Rejestr zakresów działania - druga po hero „scena" strony głównej.
 *
 * DLACZEGO NIE WEBGL, choć był dopuszczony
 *
 * Brakowało GŁĘBI i ruchu, a nie renderowania 3D. Panel leżący w przestrzeni,
 * przechylający się za kursorem, wjeżdżający z głębi, znak wodny przesuwający
 * się względem treści i to wszystko robi CSS
 * z `perspective` plus jedna pętla `requestAnimationFrame`. Silnik 3D dołożyłby
 * ok. 150 KB do każdego wejścia na stronę i wymagałby sprawnej karty
 * graficznej, żeby pokazać dokładnie to samo. Ta droga sprawdziła się już przy
 * sygnecie w hero.
 *
 * CO TU JEST TREŚCIĄ, A CO EFEKTEM
 *
 * Treścią jest instytucja: zakres, organ właściwy i droga do konkretnej
 * sprawy. Efekt ma tę treść WYNIEŚĆ, a nie ją zastąpić.
 */

/**
 * Skrót do konkretnej sprawy w obrębie zakresu.
 *
 * Wcześniej panel pokazywał wielką liczbę z podpisem („8 przewodników po
 * procedurach”), dobijającą licząc. To szablon „hero metric”, typowy dla stron
 * generowanych automatycznie, a student i tak nie robi nic z liczbą. Skróty
 * prowadzą prosto do sprawy, z którą przychodzi - każdy wskazuje istniejącą
 * podstronę albo kotwicę (sprawdzone 17.10.2026).
 */
interface Shortcut {
  key: string;
  href: string;
}

interface Scope {
  key: string;
  href: string;
  shortcuts: Shortcut[];
}

const scopes: Scope[] = [
  {
    key: "studies",
    href: "/dla-studenta",
    shortcuts: [
      { key: "podania", href: "/infopacki/podania" },
      { key: "semestr", href: "/infopacki/zaliczenie-semestru" },
      { key: "usos", href: "/infopacki/usos" },
    ],
  },
  {
    key: "rights",
    href: "/prawa-studenta",
    shortcuts: [
      { key: "prawa", href: "/prawa-studenta" },
      { key: "rzecznik", href: "/rzecznik-praw-studenta" },
      { key: "akty", href: "/prawo-dla-studenta" },
    ],
  },
  {
    key: "aid",
    href: "/stypendia",
    shortcuts: [
      { key: "prog", href: "/stypendia#miernik-progu" },
      { key: "rektora", href: "/stypendia#rektora" },
      { key: "zapomoga", href: "/stypendia#zapomoga" },
    ],
  },
  {
    key: "health",
    href: "/pomoc-psychologiczna",
    shortcuts: [
      { key: "teraz", href: "/pomoc-psychologiczna#pomoc-teraz" },
      { key: "formy", href: "/pomoc-psychologiczna#formy-wsparcia" },
    ],
  },
  {
    key: "initiatives",
    href: "/nasze-projekty",
    shortcuts: [
      { key: "projekty", href: "/nasze-projekty" },
      { key: "rekrutacja", href: "/rekrutacja" },
      { key: "organizacje", href: "/organizacje-studenckie" },
    ],
  },
  {
    key: "representation",
    href: "/transparentnosc",
    shortcuts: [
      { key: "zarzad", href: "/zarzad" },
      { key: "russ", href: "/rada-uczelniana-samorzadu-studentow" },
      { key: "transparentnosc", href: "/transparentnosc" },
    ],
  },
];

/** Co ile milisekund rejestr przechodzi do następnej pozycji sam z siebie. */
const ADVANCE_MS = 6200;
/** O ile stopni panel kładzie się za kursorem. Celowo mało - to nie zabawka. */
const TILT = 7;

/** Na miarce zamiast odnośnika stoi zwykły tekst - nie ma w co kliknąć ani czego fokusować. */
function Odnosnik({ miarka, href, className, children }: { miarka: boolean; href: string; className: string; children: ReactNode }) {
  if (miarka) return <span className={className}>{children}</span>;
  return (
    <LinkNaZadanie href={href} className={className}>
      {children}
    </LinkNaZadanie>
  );
}

/** Treść panelu. `miarka` = ta sama treść, niewidoczna, służy tylko do wysokości. */
function PanelTresc({ scope, miarka = false }: { scope: Scope; miarka?: boolean }) {
  const t = useTranslations("register");
  const Tytul = miarka ? "p" : "h3";
  return (
    <div className={styles.panelInner}>
      <p className={styles.panelOrgan}>{t(`scopes.${scope.key}.organ`)}</p>
      <Tytul className={styles.panelName}>{t(`scopes.${scope.key}.name`)}</Tytul>

      <p className={styles.panelBody}>{t(`scopes.${scope.key}.body`)}</p>

      {/* Skróty: od zakresu prosto do sprawy, z którą student przychodzi. */}
      <ul className={styles.shortcuts} aria-label={miarka ? undefined : t("shortcutsLabel")}>
        {scope.shortcuts.map((shortcut, i) => (
          <li key={shortcut.key} style={{ animationDelay: `${120 + i * 50}ms` }}>
            <Odnosnik miarka={miarka} href={shortcut.href} className={styles.shortcut}>
              <span>{t(`scopes.${scope.key}.shortcuts.${shortcut.key}`)}</span>
              <ArrowRight size={16} bold aria-hidden="true" />
            </Odnosnik>
          </li>
        ))}
      </ul>

      <Odnosnik miarka={miarka} href={scope.href} className={styles.panelLink}>
        {t(`scopes.${scope.key}.cta`)}
        <ArrowRight size={18} bold aria-hidden="true" />
      </Odnosnik>
    </div>
  );
}

export function Register() {
  const t = useTranslations("register");
  const reduce = useReducedMotion() ?? false;
  const [active, setActive] = useState(0);
  const current = scopes[active];

  /**
   * Rejestr przewija się sam, żeby sekcja żyła, zanim ktokolwiek jej dotknie.
   * Dwa warunki, bez których byłoby to wrogie:
   * - przy `prefers-reduced-motion` nie rusza wcale;
   * - PIERWSZE kliknięcie zatrzymuje go NA STAŁE. Spis, który przeskakuje pod
   *   palcem czytającego, jest gorszy od statycznego.
   */
  const [taken, setTaken] = useState(false);
  /**
   * Wstrzymanie na czas czytania: kursor nad sekcją albo fokus w niej.
   * Bez tego panel potrafił zmienić się pod ręką kogoś, kto właśnie celował
   * w skrót, a z klawiatury - w trakcie przechodzenia po odnośnikach.
   */
  const [hold, setHold] = useState(false);
  /** Poza ekranem rejestr stoi - nie zmienia strony komuś, kto czyta dalej. */
  const [naEkranie, setNaEkranie] = useState(false);
  const sekcja = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!sekcja.current) return;
    const obserwator = new IntersectionObserver(([wpis]) => setNaEkranie(wpis.isIntersecting));
    obserwator.observe(sekcja.current);
    return () => obserwator.disconnect();
  }, []);
  useEffect(() => {
    if (taken || reduce || hold || !naEkranie) return;
    const id = window.setInterval(() => setActive((i) => (i + 1) % scopes.length), ADVANCE_MS);
    return () => window.clearInterval(id);
  }, [taken, reduce, hold, naEkranie]);

  const stageRef = useRef<HTMLDivElement>(null);

  /**
   * W jednej kolumnie panel stoi NAD spisem. Kliknięcie w dolny wiersz zmieniało
   * treść poza ekranem i wyglądało, jakby nic się nie stało. Przewijamy do
   * panelu tylko wtedy, gdy jego góra uciekła pod menu.
   */
  const revealPanel = () => {
    const stage = stageRef.current;
    if (!stage || !window.matchMedia("(max-width: 1023px)").matches) return;
    if (stage.getBoundingClientRect().top >= 72) return;
    stage.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };

  /**
   * Pochylenie panelu za kursorem - tylko przy precyzyjnym wskaźniku. Skrypt
   * podaje kąt w zmiennych CSS, a wygładza go `transition` na `.panel`.
   */
  useEffect(() => {
    const host = stageRef.current;
    if (!host || reduce || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    let frame = 0;
    const ustaw = (x: number, y: number) => {
      host.style.setProperty("--rx", `${(-TILT * y).toFixed(2)}deg`);
      host.style.setProperty("--ry", `${(TILT * x).toFixed(2)}deg`);
    };
    const wZakresie = (v: number) => Math.max(-1, Math.min(1, v));
    const onMove = (event: PointerEvent) => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const box = host.getBoundingClientRect();
        // Sekcja poza ekranem: nie ma czego pochylać.
        if (box.bottom < 0 || box.top > window.innerHeight) return;
        // Normalizujemy względem środka PANELU, nie okna: panel ma reagować na
        // to, gdzie kursor jest w stosunku do niego.
        ustaw(
          wZakresie((event.clientX - (box.left + box.width / 2)) / (box.width / 2)),
          wZakresie((event.clientY - (box.top + box.height / 2)) / (box.height / 2)),
        );
      });
    };
    const reset = () => {
      cancelAnimationFrame(frame);
      ustaw(0, 0);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    document.addEventListener("pointerleave", reset);
    return () => {
      reset();
      window.removeEventListener("pointermove", onMove);
      document.removeEventListener("pointerleave", reset);
    };
  }, [reduce]);

  return (
    <section
      ref={sekcja}
      id="zakresy"
      className={styles.register}
      aria-labelledby="register-title"
      onPointerEnter={() => setHold(true)}
      onPointerLeave={() => setHold(false)}
      onFocus={() => setHold(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setHold(false);
      }}
    >
      <span className={styles.aura} aria-hidden="true" />

      {/* Bez etykiety nad tytułem: „Z czym do nas” powtarzało nagłówek słowo
          w słowo. Głowa ma tę samą siatkę co korpus, więc opis stoi dokładnie
          nad panelem. */}
      <div className={styles.head}>
        <h2 id="register-title" className={styles.heading}>
          {t("heading")}
        </h2>
        <p className={styles.lead}>{t("lead")}</p>
      </div>

      <div className={styles.body}>
        {/* Spis. Pozycje są przyciskami, nie odnośnikami: przełączają widok,
            a do podstrony prowadzi jeden odnośnik w panelu - pełnowymiarowy
            i opisany, zamiast sześciu drobnych celów. */}
        <ol className={styles.index}>
          {scopes.map((scope, i) => (
            <li key={scope.key}>
              <button
                type="button"
                aria-pressed={i === active}
                aria-controls="register-detail"
                className={styles.row}
                data-active={i === active ? "true" : undefined}
                onClick={() => {
                  setTaken(true);
                  setActive(i);
                  revealPanel();
                }}
              >
                <span className={styles.rowNumber}>{String(i + 1).padStart(2, "0")}</span>
                <span className={styles.rowName}>{t(`scopes.${scope.key}.name`)}</span>
                <span className={styles.rowOrgan}>{t(`scopes.${scope.key}.organ`)}</span>
                <span className={styles.rowRule} aria-hidden="true" />
              </button>
            </li>
          ))}
        </ol>

        {/* Scena: perspektywa żyje TUTAJ, żeby panel mógł się w niej położyć. */}
        <div ref={stageRef} className={styles.stage}>
          <div className={styles.panel}>
            {/* Numer zakresu jako znak wodny - leży GŁĘBIEJ niż treść panelu,
                więc przy pochyleniu przesuwa się względem niej. To jest cała
                sztuczka głębi: dwie warstwy na różnym `translateZ`. */}
            <span key={`mark-${current.key}`} className={styles.watermark} aria-hidden="true">
              {String(active + 1).padStart(2, "0")}
            </span>

            {/* Ogłaszamy zmianę dopiero po wyborze użytkownika. Przy samoczynnym
                przewijaniu czytnik ekranu odczytywał nowy panel co 6 sekund,
                przerywając wszystko, co akurat czytał. */}
            <div
              id="register-detail"
              className={styles.panelContent}
              aria-live={taken ? "polite" : "off"}
            >
              {/* `key` wymusza ponowne odtworzenie wejścia przy zmianie zakresu -
                  panel wjeżdża z głębi, zamiast podmienić tekst na miejscu. */}
              <PanelTresc key={current.key} scope={current} />
            </div>

            {/* Niewidoczne miarki w tej samej komórce siatki: panel ma zawsze
                wysokość najdłuższego zakresu. Bez nich na telefonie każda zmiana
                przesuwała wszystko, co stoi niżej (do 95 px). */}
            {scopes.map((scope) => (
              <div key={scope.key} className={styles.miarka} aria-hidden="true">
                <PanelTresc scope={scope} miarka />
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
