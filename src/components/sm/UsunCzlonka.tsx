"use client";

import { useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { usunCzlonkaAkcja, type UsunCzlonkaResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/**
 * „Usuń wpis” w składzie. Osobę bez ocen usuwa od razu (po potwierdzeniu).
 * Jeśli ma już oceny, serwer odmawia i pojawia się drugi przycisk „Usuń
 * razem z ocenami” - świadomy krok, bo znikają też jej formularze i wyniki.
 */
export function UsunCzlonka({ czlonekId, osoba }: { czlonekId: string; osoba: string }) {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<UsunCzlonkaResult | null>(null);
  const [pending, startTransition] = useTransition();
  const maOceny = wynik?.status === "ma_oceny";

  const usun = (zOcenami: boolean) => {
    const pytanie = zOcenami ? t("sklad.usunZOcenamiPotwierdz", { osoba }) : t("sklad.usunPotwierdz", { osoba });
    if (!window.confirm(pytanie)) return;
    const dane = new FormData();
    dane.set("czlonekId", czlonekId);
    if (zOcenami) dane.set("zOcenami", "1");
    startTransition(async () => setWynik(await usunCzlonkaAkcja(dane)));
  };

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "ma_oceny" || wynik.status === "nie_znaleziono"
        ? t(`sklad.bledy.${wynik.status}`)
        : wynik.status === "zle_dane"
          ? t("sklad.bledy.nie_znaleziono")
          : t(`bledyWspolne.${wynik.status}`);

  return (
    <div className={styles.inline}>
      <button type="button" disabled={pending} onClick={() => usun(maOceny)} className={styles.secondary}>
        {maOceny ? t("sklad.usunZOcenami") : t("sklad.usun")}
        <span className="sr-only">: {osoba}</span>
      </button>
      <KomunikatAkcji ok={wynik?.status === "ok" ? t("sklad.usunieto") : ""} blad={blad} />
    </div>
  );
}
