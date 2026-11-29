"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { PaperPlaneTilt } from "@phosphor-icons/react";
import { przypomnijTerazAkcja, type PrzypomnijTerazResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/** „Przypomnij teraz” - mail do oceniających, którzy nie oddali jeszcze formularza (tylko w trakcie okna). */
export function PrzypomnijTeraz({ projektId }: { projektId: string }) {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<PrzypomnijTerazResult | null>(null);
  const [pending, startTransition] = useTransition();

  let ok = "";
  let blad = "";
  if (wynik && !pending) {
    if (wynik.status === "ok") {
      ok =
        wynik.wyslane === 0 && wynik.nieWyslane === 0
          ? t("przypomnij.nikt")
          : wynik.wyslane > 0
            ? t("przypomnij.wyslano", { n: wynik.wyslane })
            : "";
      if (wynik.nieWyslane > 0) blad = t("przypomnij.nieWyslane", { n: wynik.nieWyslane });
    } else if (
      wynik.status === "zle_dane" ||
      wynik.status === "okno_zamkniete" ||
      wynik.status === "brak_poczty" ||
      wynik.status === "blad_poczty"
    ) {
      blad = t(`przypomnij.bledy.${wynik.status}`);
    } else if (wynik.status === "error") {
      // Wspólne „Nie udało się zapisać” nie pasuje do wysyłki.
      blad = t("przypomnij.bledy.blad_poczty");
    } else {
      blad = t(`bledyWspolne.${wynik.status}`);
    }
  }

  return (
    <div className={styles.actions}>
      <button
        type="button"
        disabled={pending}
        className={styles.secondary}
        onClick={() => startTransition(async () => setWynik(await przypomnijTerazAkcja(projektId)))}
      >
        <PaperPlaneTilt size={18} weight="bold" aria-hidden="true" />
        {pending ? t("przypomnij.wysylam") : t("przypomnij.przycisk")}
      </button>
      <KomunikatAkcji ok={ok} blad={blad} />
    </div>
  );
}
