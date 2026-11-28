"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { FloppyDisk, Plus } from "@phosphor-icons/react";
import { zapiszProjektAkcja, type ZapiszProjektResult } from "@/app/actions/sm";
import { useRouter } from "@/i18n/navigation";
import type { Projekt } from "@/lib/sm/repo-projekty";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

const SKALE = ["male", "srednie", "wieksze", "duze"] as const;

/**
 * Dane projektu: nazwa, skala, miesiąc startu (z flagą „start w połowie”)
 * i miesiąc finałowy. Bez `projekt` - nowy projekt, po zapisie przejście do
 * jego strony; z `projekt` - edycja w miejscu. Walidację robi akcja serwera.
 */
export function ProjektForm({ projekt, labelledBy }: { projekt?: Projekt; labelledBy: string }) {
  const t = useTranslations("sm");
  const uid = useId();
  const router = useRouter();
  const [wynik, setWynik] = useState<ZapiszProjektResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane"
        ? t("projektForm.bledy.zle_dane")
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      aria-labelledby={labelledBy}
      className={styles.fields}
      onSubmit={(e) => {
        e.preventDefault();
        const dane = new FormData(e.currentTarget);
        startTransition(async () => {
          const r = await zapiszProjektAkcja(dane);
          setWynik(r);
          if (r.status === "ok" && !projekt) router.push(`/strefa-dzialacza/system-motywacyjny/${r.id}`);
        });
      }}
    >
      {projekt && <input type="hidden" name="id" value={projekt.id} />}

      <div className={`${styles.field} ${styles.fieldWide}`}>
        <label htmlFor={`${uid}-n`} className={styles.label}>
          {t("projektForm.nazwa")}
        </label>
        <input id={`${uid}-n`} name="nazwa" required maxLength={200} defaultValue={projekt?.nazwa} className={styles.input} />
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-s`} className={styles.label}>
          {t("projektForm.skala")}
        </label>
        <select id={`${uid}-s`} name="skala" defaultValue={projekt?.skala ?? "srednie"} aria-describedby={`${uid}-sh`} className={styles.select}>
          {SKALE.map((s) => (
            <option key={s} value={s}>
              {t(`skale.${s}`)}
            </option>
          ))}
        </select>
        <p id={`${uid}-sh`} className={styles.hint}>
          {t("projektForm.skalaHint")}
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-st`} className={styles.label}>
          {t("projektForm.start")}
        </label>
        <input
          id={`${uid}-st`}
          name="startMiesiac"
          type="month"
          required
          placeholder={t("projektForm.formatMiesiaca")}
          defaultValue={projekt?.startMiesiac}
          className={styles.input}
        />
        <label className={styles.check}>
          <input type="checkbox" name="startWPolowie" defaultChecked={projekt?.startWPolowie} aria-describedby={`${uid}-ph`} />
          <span>{t("projektForm.startWPolowie")}</span>
        </label>
        <p id={`${uid}-ph`} className={styles.hint}>
          {t("projektForm.startWPolowieHint")}
        </p>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-f`} className={styles.label}>
          {t("projektForm.final")}
        </label>
        <input
          id={`${uid}-f`}
          name="finalMiesiac"
          type="month"
          required
          placeholder={t("projektForm.formatMiesiaca")}
          defaultValue={projekt?.finalMiesiac}
          aria-describedby={`${uid}-fh`}
          className={styles.input}
        />
        <p id={`${uid}-fh`} className={styles.hint}>
          {t("projektForm.finalHint")}
        </p>
      </div>

      <div className={`${styles.actions} ${styles.fieldWide}`}>
        <button type="submit" disabled={pending} className={styles.primary}>
          {projekt ? <FloppyDisk size={18} weight="bold" aria-hidden="true" /> : <Plus size={18} weight="bold" aria-hidden="true" />}
          {pending ? t("projektForm.zapisuje") : projekt ? t("projektForm.zapisz") : t("projektForm.zaloz")}
        </button>
        <KomunikatAkcji ok={wynik?.status === "ok" && projekt ? t("projektForm.zapisano") : ""} blad={blad} />
      </div>
    </form>
  );
}
