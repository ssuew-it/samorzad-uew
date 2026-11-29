"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { usunCzlonkaAkcja, type UsunCzlonkaResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/**
 * „Usuń wpis” - na pomyłki w składzie. Serwer odmówi, jeśli osoba ma już
 * oceny (wtedy zostaje zakończenie okresu), więc tu wystarczy potwierdzenie.
 */
export function UsunCzlonka({ czlonekId, osoba }: { czlonekId: string; osoba: string }) {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<UsunCzlonkaResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "ma_oceny" || wynik.status === "nie_znaleziono"
        ? t(`sklad.bledy.${wynik.status}`)
        : wynik.status === "zle_dane"
          ? t("sklad.bledy.nie_znaleziono")
          : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      className={styles.inline}
      onSubmit={(e) => {
        e.preventDefault();
        if (!window.confirm(t("sklad.usunPotwierdz", { osoba }))) return;
        const dane = new FormData(e.currentTarget);
        startTransition(async () => setWynik(await usunCzlonkaAkcja(dane)));
      }}
    >
      <input type="hidden" name="czlonekId" value={czlonekId} />
      <button type="submit" disabled={pending} className={styles.secondary}>
        {t("sklad.usun")}
        <span className="sr-only">: {osoba}</span>
      </button>
      <KomunikatAkcji ok={wynik?.status === "ok" ? t("sklad.usunieto") : ""} blad={blad} />
    </form>
  );
}
