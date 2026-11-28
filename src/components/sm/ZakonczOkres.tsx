"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { zakonczOkresAkcja, type ZakonczOkresResult } from "@/app/actions/sm";
import type { OpcjaMiesiaca } from "./DodajCzlonka";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/**
 * Koniec okresu jednej osoby w składzie (ostatni miesiąc włącznie). Do wyboru
 * tylko miesiące projektu od początku jej okresu - wcześniejszy koniec i tak
 * odrzuciłby serwer („zly_zakres”).
 */
export function ZakonczOkres({
  czlonekId,
  osoba,
  miesiace,
  domyslny,
  maKoniec,
}: {
  czlonekId: string;
  osoba: string;
  miesiace: OpcjaMiesiaca[];
  domyslny: string;
  maKoniec: boolean;
}) {
  const t = useTranslations("sm");
  const uid = useId();
  const [wynik, setWynik] = useState<ZakonczOkresResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "zly_zakres" || wynik.status === "nie_znaleziono"
        ? t(`sklad.bledy.${wynik.status === "zle_dane" ? "zly_zakres" : wynik.status}`)
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      className={styles.inline}
      onSubmit={(e) => {
        e.preventDefault();
        const dane = new FormData(e.currentTarget);
        startTransition(async () => setWynik(await zakonczOkresAkcja(dane)));
      }}
    >
      <input type="hidden" name="czlonekId" value={czlonekId} />
      <label htmlFor={`${uid}-m`} className="sr-only">
        {t("sklad.ostatni")} - {osoba}
      </label>
      <select id={`${uid}-m`} name="doMiesiaca" defaultValue={domyslny} className={styles.select}>
        {miesiace.map((m) => (
          <option key={m.value} value={m.value}>
            {m.label}
          </option>
        ))}
      </select>
      <button type="submit" disabled={pending} className={styles.secondary}>
        {maKoniec ? t("sklad.zmienKoniec") : t("sklad.zakoncz")}
        <span className="sr-only">: {osoba}</span>
      </button>
      <KomunikatAkcji ok={wynik?.status === "ok" ? t("sklad.zapisano") : ""} blad={blad} />
    </form>
  );
}
