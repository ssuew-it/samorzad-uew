"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { FloppyDisk } from "@phosphor-icons/react";
import { zapiszMnoznikAkcja, type ZapiszMnoznikResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/**
 * Jeden wiersz tabeli mnożników (skala × grupa). Liczby można wpisać z
 * przecinkiem - akcja serwera przyjmuje oba zapisy.
 */
export function MnoznikForm({
  skala,
  grupa,
  nazwa,
  grupaNazwa,
  zwykly,
  finalowy,
  brakWiersza,
}: {
  skala: string;
  grupa: string;
  nazwa: string;
  grupaNazwa: string;
  zwykly: string;
  finalowy: string;
  brakWiersza: boolean;
}) {
  const t = useTranslations("sm");
  const uid = useId();
  const [wynik, setWynik] = useState<ZapiszMnoznikResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "forbidden"
        ? t(`mnozniki.bledy.${wynik.status}`)
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      aria-label={nazwa}
      className={styles.multRow}
      onSubmit={(e) => {
        e.preventDefault();
        const dane = new FormData(e.currentTarget);
        startTransition(async () => setWynik(await zapiszMnoznikAkcja(dane)));
      }}
    >
      <input type="hidden" name="skala" value={skala} />
      <input type="hidden" name="grupa" value={grupa} />
      <div>
        <p className={styles.multGroup}>{grupaNazwa}</p>
        {brakWiersza && <p className={styles.hint}>{t("mnozniki.brakWiersza")}</p>}
      </div>
      <div className={styles.field}>
        <label htmlFor={`${uid}-z`} className={styles.label}>
          {t("mnozniki.zwykly")}
        </label>
        <input id={`${uid}-z`} name="zwykly" inputMode="decimal" required defaultValue={zwykly} className={styles.input} />
      </div>
      <div className={styles.field}>
        <label htmlFor={`${uid}-f`} className={styles.label}>
          {t("mnozniki.finalowy")}
        </label>
        <input
          id={`${uid}-f`}
          name="finalowy"
          inputMode="decimal"
          defaultValue={finalowy}
          aria-describedby={`${uid}-fh`}
          className={styles.input}
        />
        <p id={`${uid}-fh`} className="sr-only">
          {t("mnozniki.finalowyHint")}
        </p>
      </div>
      <button type="submit" disabled={pending} className={styles.primary}>
        <FloppyDisk size={18} weight="bold" aria-hidden="true" />
        {pending ? t("mnozniki.zapisuje") : t("mnozniki.zapisz")}
      </button>
      <div className={styles.multStatus}>
        <KomunikatAkcji ok={wynik?.status === "ok" ? t("mnozniki.zapisano") : ""} blad={blad} />
      </div>
    </form>
  );
}
