"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { ArrowRight, X } from "@phosphor-icons/react";
import { Link } from "@/i18n/navigation";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { RIGHT_KEYS as rightKeys, rzecznikHref, type RightKey } from "@/lib/prawa-studenta";
import { articleId, RIGHT_ICONS } from "./wspolne";
import styles from "../PrawaStudenta.module.css";

interface Wybor {
  selected: RightKey | null;
  /** Licznik wyborów - restartuje animację podświetlenia przy ponownym wyborze. */
  pulse: number;
  choose: (key: RightKey) => void;
  clear: () => void;
}

const WyborContext = createContext<Wybor>({ selected: null, pulse: 0, choose: () => {}, clear: () => {} });

/** Łączy wybór sytuacji z opisem prawa niżej. Treść między nimi renderuje serwer. */
export function PrawaWybor({ children }: { children: ReactNode }) {
  const [selected, setSelected] = useState<RightKey | null>(null);
  const [pulse, setPulse] = useState(0);
  const choose = (key: RightKey) => {
    setSelected(key);
    setPulse((n) => n + 1);
  };
  return <WyborContext value={{ selected, pulse, choose, clear: () => setSelected(null) }}>{children}</WyborContext>;
}

/** Wybór sytuacji i wynik z następnym krokiem. */
export function PrawaSelektor() {
  const t = useTranslations("prawaStudenta");
  const reduce = useReducedMotion();
  const { selected, pulse, choose, clear } = useContext(WyborContext);

  /** Płynne przejście do artykułu (lub natychmiastowe przy ograniczonym ruchu). */
  const goTo = (key: RightKey) => (event: React.MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault();
    const el = document.getElementById(articleId(key));
    if (!el) return;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    history.replaceState(null, "", `#${articleId(key)}`);
  };

  return (
      <div className={styles.selector}>
        <div className={styles.selectorHead}>
          <h2 id="prawa-selector-heading" className={styles.selectorHeading}>
            {t("selector.heading")}
          </h2>
          <p className={styles.selectorLead}>{t("selector.lead")}</p>
        </div>

        <fieldset className={styles.cases}>
          <legend className="sr-only">{t("selector.legend")}</legend>
          {rightKeys.map((key) => {
            const CaseIcon = RIGHT_ICONS[key];
            return (
            <label key={key} className={styles.case} data-checked={selected === key ? "true" : undefined}>
              <input
                type="radio"
                name="prawa-case"
                value={key}
                checked={selected === key}
                onChange={() => choose(key)}
                // Ponowne kliknięcie zaznaczonej opcji nie wywołuje onChange,
                // a ma powtórzyć podświetlenie artykułu.
                onClick={() => {
                  if (selected === key) choose(key);
                }}
                className={styles.caseInput}
              />
              <span className={styles.caseRef} aria-hidden="true">
                <CaseIcon size={20} weight="regular" />
              </span>
              <span className={styles.caseText}>{t(`selector.cases.${key}`)}</span>
            </label>
            );
          })}
        </fieldset>

        {/* Wynik ogłaszany grzecznie - bez zabierania fokusu z wyboru. */}
        <div className={styles.result} aria-live="polite">
          {selected && (
            <div key={`${selected}-${pulse}`} className={styles.resultInner}>
              <p className={styles.resultMatch}>
                {t("selector.matched", { title: t(`rights.${selected}.title`) })}
              </p>
              <p className={styles.resultNext}>
                {t("selector.next")}{" "}
                {/* Wybrana sytuacja jedzie do formularza Rzecznika jako gotowy temat. */}
                <Link href={rzecznikHref(selected)} className={styles.resultLink}>
                  {t("broken.cta")}
                  <ArrowRight size={14} weight="bold" aria-hidden="true" />
                </Link>
              </p>
              <div className={styles.resultActions}>
                <a href={`#${articleId(selected)}`} onClick={goTo(selected)} className={styles.resultGo}>
                  {t("selector.goTo")}
                </a>
                <button type="button" className={styles.resultReset} onClick={() => clear()}>
                  <X size={14} weight="bold" aria-hidden="true" />
                  {t("selector.reset")}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
  );
}

/**
 * Ramka opisu prawa: podświetlenie i rozwinięcie „Co to znaczy” po wyborze.
 *
 * Celowo BEZ automatycznego przewijania: wynik z następnym krokiem pojawia
 * się tuż pod wyborem, a przeniesienie strony gdzie indziej zabrałoby go
 * sprzed oczu (a czytnikowi ekranu - kontekst). Do artykułu prowadzi
 * przycisk „Przejdź do opisu”.
 */
export function PrawoArtykul({ right, children }: { right: RightKey; children: ReactNode }) {
  const { selected, pulse } = useContext(WyborContext);
  const ref = useRef<HTMLLIElement>(null);
  const wybrany = selected === right;

  useEffect(() => {
    const details = wybrany ? ref.current?.querySelector("details") : null;
    if (details) details.open = true;
  }, [wybrany, pulse]);

  return (
    <li ref={ref} id={articleId(right)} className={`reveal ${styles.article}`} data-selected={wybrany ? "true" : undefined}>
      {/* Poświata wybranego artykułu: nowy `key` przy każdym wyborze montuje ją
          od nowa, więc animacja rusza także przy ponownym wyborze. */}
      {wybrany && <span key={`glow-${pulse}`} className={styles.glow} aria-hidden="true" />}
      {children}
    </li>
  );
}
