"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Flask, LockSimple, Trash } from "@phosphor-icons/react";
import {
  uruchomRundeTestowaAkcja,
  usunRundeTestowaAkcja,
  zamknijRundeTestowaAkcja,
  type RundaTestowaResult,
} from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

export interface RundaWidok {
  /** Nazwa miesiąca rundy, np. „grudzień 2026”. */
  miesiac: string;
  /** Gotowy tekst daty uruchomienia. */
  otwarta: string;
  zamknieta: boolean;
  uruchomil: string;
}

/**
 * Runda testowa w panelu projektu (runda-testowa.ts): uruchomienie z mailami
 * „[TEST]”, zamknięcie z wynikami i usunięcie wszystkiego. Usunięcie wymaga
 * drugiego kliknięcia - kasuje oceny i wyniki rundy bez możliwości cofnięcia.
 */
export function RundaTestowa({
  projektId,
  runda,
  miesiacNowej,
  dostepna,
}: {
  projektId: string;
  runda: RundaWidok | null;
  /** Miesiąc, za który ruszy nowa runda (bieżący kalendarzowy). */
  miesiacNowej: string;
  /** Czy projekt trwa w tym miesiącu - bez tego runda nie ruszy. */
  dostepna: boolean;
}) {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<{ akcja: "start" | "zamknij" | "usun"; r: RundaTestowaResult } | null>(null);
  const [potwierdz, setPotwierdz] = useState(false);
  const [pending, startTransition] = useTransition();

  const uruchom = (akcja: "start" | "zamknij" | "usun", fn: (id: string) => Promise<RundaTestowaResult>) =>
    startTransition(async () => {
      setPotwierdz(false);
      setWynik({ akcja, r: await fn(projektId) });
    });

  let ok = "";
  let blad = "";
  if (wynik && !pending) {
    const { akcja, r } = wynik;
    if (r.status === "ok") {
      if (akcja === "usun") ok = t("runda.usunieto");
      else if (r.bezPoczty) blad = t("runda.bezPoczty");
      else {
        ok = akcja === "start" ? t("runda.uruchomiono", { n: r.wyslane }) : t("runda.zamknieto", { n: r.wyslane });
        if (r.nieWyslane > 0) blad = t("runda.nieWyslane", { n: r.nieWyslane });
      }
    } else if (r.status === "unauthorized" || r.status === "forbidden" || r.status === "not_configured") {
      blad = t(`bledyWspolne.${r.status}`);
    } else {
      blad = t(`runda.bledy.${r.status}`);
    }
  }

  return (
    <div className={styles.formCard}>
      <p className={styles.lead}>{t("runda.opis", { miesiac: runda?.miesiac ?? miesiacNowej })}</p>

      {runda ? (
        <p className={styles.lead}>
          <strong className="text-ink-primary">
            {runda.zamknieta ? t("runda.zamknieta", { miesiac: runda.miesiac }) : t("runda.trwa", { miesiac: runda.miesiac })}
          </strong>{" "}
          {t("runda.kto", { kiedy: runda.otwarta, kto: runda.uruchomil })}
        </p>
      ) : !dostepna ? (
        <p className={styles.muted}>{t("runda.niedostepna", { miesiac: miesiacNowej })}</p>
      ) : null}

      <div className={styles.actions}>
        {!runda && dostepna && (
          <button type="button" disabled={pending} className={`${styles.secondary} ${styles.wrapLabel}`} onClick={() => uruchom("start", uruchomRundeTestowaAkcja)}>
            <Flask size={18} weight="bold" aria-hidden="true" />
            {pending ? t("runda.pracuje") : t("runda.uruchom", { miesiac: miesiacNowej })}
          </button>
        )}
        {runda && !runda.zamknieta && (
          <button type="button" disabled={pending} className={`${styles.secondary} ${styles.wrapLabel}`} onClick={() => uruchom("zamknij", zamknijRundeTestowaAkcja)}>
            <LockSimple size={18} weight="bold" aria-hidden="true" />
            {pending ? t("runda.pracuje") : t("runda.zamknij")}
          </button>
        )}
        {runda && !potwierdz && (
          <button type="button" disabled={pending} className={`${styles.secondary} ${styles.wrapLabel}`} onClick={() => setPotwierdz(true)}>
            <Trash size={18} weight="bold" aria-hidden="true" />
            {t("runda.usun")}
          </button>
        )}
        <KomunikatAkcji ok={ok} blad={blad} />
      </div>

      {runda && potwierdz && (
        <div role="group" aria-label={t("runda.usun")} className={styles.actions}>
          <p className={styles.lead}>{t("runda.usunPytanie")}</p>
          <button type="button" disabled={pending} className={`${styles.secondary} ${styles.wrapLabel}`} onClick={() => uruchom("usun", usunRundeTestowaAkcja)}>
            {pending ? t("runda.pracuje") : t("runda.usunTak")}
          </button>
          <button type="button" disabled={pending} className={`${styles.secondary} ${styles.wrapLabel}`} onClick={() => setPotwierdz(false)}>
            {t("runda.anuluj")}
          </button>
        </div>
      )}
    </div>
  );
}
