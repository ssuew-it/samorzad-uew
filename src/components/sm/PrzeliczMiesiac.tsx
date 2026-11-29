"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { przeliczMiesiacAkcja, type PrzeliczMiesiacResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/** „Przelicz miesiąc ponownie” - liczy i zamraża wyniki od nowa, z wpisem do historii. */
export function PrzeliczMiesiac({ projektId, miesiac }: { projektId: string; miesiac: string }) {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<PrzeliczMiesiacResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "okno_niezamkniete"
        ? t(`wyniki.bledy.${wynik.status}`)
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <div className={styles.actions}>
      <button
        type="button"
        disabled={pending}
        className={styles.primary}
        onClick={() => startTransition(async () => setWynik(await przeliczMiesiacAkcja(projektId, miesiac)))}
      >
        <ArrowsClockwise size={18} weight="bold" aria-hidden="true" />
        {pending ? t("wyniki.przeliczam") : t("wyniki.przelicz")}
      </button>
      <KomunikatAkcji ok={wynik?.status === "ok" && !pending ? t("wyniki.przeliczono") : ""} blad={blad} />
    </div>
  );
}
