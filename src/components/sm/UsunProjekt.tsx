"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { Trash } from "@phosphor-icons/react";
import { useRouter } from "@/i18n/navigation";
import { usunProjektAkcja, type UsunProjektResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/** Usunięcie całego projektu (skład, oceny, wyniki) - po potwierdzeniu nazwą projektu. */
export function UsunProjekt({ projektId, nazwa }: { projektId: string; nazwa: string }) {
  const t = useTranslations("sm");
  const router = useRouter();
  const [wynik, setWynik] = useState<UsunProjektResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "nie_znaleziono"
        ? t("usunProjekt.nieZnaleziono")
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      className={styles.inline}
      onSubmit={(e) => {
        e.preventDefault();
        // Usunięcie kasuje też oceny i wyniki - potwierdzenie wpisaniem nazwy,
        // żeby nikt nie skasował projektu jednym przypadkowym kliknięciem.
        const wpisane = window.prompt(t("usunProjekt.potwierdz", { nazwa }));
        if (wpisane === null) return;
        if (wpisane.trim() !== nazwa.trim()) {
          window.alert(t("usunProjekt.zlaNazwa"));
          return;
        }
        const dane = new FormData(e.currentTarget);
        startTransition(async () => {
          const w = await usunProjektAkcja(dane);
          setWynik(w);
          if (w.status === "ok") router.push("/strefa-dzialacza/system-motywacyjny");
        });
      }}
    >
      <input type="hidden" name="projektId" value={projektId} />
      <button type="submit" disabled={pending} className={styles.secondary}>
        <Trash size={18} weight="bold" aria-hidden="true" />
        {t("usunProjekt.przycisk")}
      </button>
      <KomunikatAkcji ok="" blad={blad} />
    </form>
  );
}
