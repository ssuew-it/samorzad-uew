"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { EnvelopeSimple } from "@phosphor-icons/react";
import { wyslijMaileTestoweAkcja, type MaileTestoweResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/** „Wyślij mi przykładowe maile” - podgląd maili systemu na własnej skrzynce, poza oknem ocen. */
export function MaileTestowe() {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<MaileTestoweResult | null>(null);
  const [pending, startTransition] = useTransition();

  let ok = "";
  let blad = "";
  if (wynik && !pending) {
    if (wynik.status === "ok") {
      if (wynik.wyslane > 0) ok = t("maileTestowe.wyslano", { n: wynik.wyslane });
      if (wynik.nieWyslane > 0) blad = t("maileTestowe.nieWyslane", { n: wynik.nieWyslane });
    } else if (wynik.status === "brak_poczty" || wynik.status === "blad_poczty" || wynik.status === "error") {
      blad = t(wynik.status === "brak_poczty" ? "maileTestowe.brak_poczty" : "maileTestowe.blad_poczty");
    } else {
      blad = t(`bledyWspolne.${wynik.status}`);
    }
  }

  return (
    <>
      <p className={styles.hint}>{t("maileTestowe.opis")}</p>
      <div className={styles.actions}>
        <button
          type="button"
          disabled={pending}
          className={styles.secondary}
          onClick={() => startTransition(async () => setWynik(await wyslijMaileTestoweAkcja()))}
        >
          <EnvelopeSimple size={18} weight="bold" aria-hidden="true" />
          {pending ? t("maileTestowe.wysylam") : t("maileTestowe.przycisk")}
        </button>
        <KomunikatAkcji ok={ok} blad={blad} />
      </div>
    </>
  );
}
