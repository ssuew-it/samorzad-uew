"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { UserPlus } from "@phosphor-icons/react";
import { dodajCzlonkaAkcja, type DodajCzlonkaResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

const FUNKCJE = ["kg", "wice", "cz", "team", "zewnetrzny"] as const;

export interface OpcjaMiesiaca {
  value: string;
  label: string;
}

/**
 * Dodanie osoby do składu projektu od wybranego miesiąca (opcjonalnie do
 * miesiąca). Nakładające się okresy tej samej osoby odrzuca serwer - tu
 * tylko pokazujemy, co poszło nie tak.
 */
export function DodajCzlonka({
  projektId,
  miesiace,
  labelledBy,
}: {
  projektId: string;
  miesiace: OpcjaMiesiaca[];
  labelledBy: string;
}) {
  const t = useTranslations("sm");
  const uid = useId();
  const [wynik, setWynik] = useState<DodajCzlonkaResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "nakladajace_okresy"
        ? t(`sklad.bledy.${wynik.status}`)
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      aria-labelledby={labelledBy}
      className={styles.fields}
      onSubmit={(e) => {
        e.preventDefault();
        const formularz = e.currentTarget;
        const dane = new FormData(formularz);
        startTransition(async () => {
          const r = await dodajCzlonkaAkcja(dane);
          setWynik(r);
          if (r.status === "ok") formularz.reset();
        });
      }}
    >
      <input type="hidden" name="projektId" value={projektId} />

      <div className={styles.field}>
        <label htmlFor={`${uid}-e`} className={styles.label}>
          {t("sklad.email")}
        </label>
        <input
          id={`${uid}-e`}
          name="email"
          type="email"
          required
          autoComplete="off"
          spellCheck={false}
          aria-describedby={`${uid}-eh`}
          className={styles.input}
        />
        <p id={`${uid}-eh`} className={styles.hint}>
          {t("sklad.emailHint")}
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-i`} className={styles.label}>
          {t("sklad.imieNazwisko")}
        </label>
        <input id={`${uid}-i`} name="imieNazwisko" required maxLength={200} autoComplete="off" className={styles.input} />
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-f`} className={styles.label}>
          {t("sklad.funkcja")}
        </label>
        <select id={`${uid}-f`} name="funkcja" defaultValue="team" className={styles.select}>
          {FUNKCJE.map((f) => (
            <option key={f} value={f}>
              {t(`funkcje.${f}`)}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-p`} className={styles.label}>
          {t("sklad.pion")}
        </label>
        <input id={`${uid}-p`} name="pion" maxLength={200} aria-describedby={`${uid}-ph`} className={styles.input} />
        <p id={`${uid}-ph`} className={styles.hint}>
          {t("sklad.pionHint")}
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-od`} className={styles.label}>
          {t("sklad.od")}
        </label>
        <select id={`${uid}-od`} name="odMiesiaca" defaultValue={miesiace[0]?.value} className={styles.select}>
          {miesiace.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-do`} className={styles.label}>
          {t("sklad.do")}
        </label>
        <select id={`${uid}-do`} name="doMiesiaca" defaultValue="" className={styles.select}>
          <option value="">{t("sklad.doBrak")}</option>
          {miesiace.map((m) => (
            <option key={m.value} value={m.value}>
              {m.label}
            </option>
          ))}
        </select>
      </div>

      <div className={`${styles.actions} ${styles.fieldWide}`}>
        <button type="submit" disabled={pending} className={styles.primary}>
          <UserPlus size={18} weight="bold" aria-hidden="true" />
          {pending ? t("sklad.dodaje") : t("sklad.dodaj")}
        </button>
        <KomunikatAkcji ok={wynik?.status === "ok" ? t("sklad.dodano") : ""} blad={blad} />
      </div>
    </form>
  );
}
