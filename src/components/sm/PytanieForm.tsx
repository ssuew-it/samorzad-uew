"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { FloppyDisk, Plus, Trash } from "@phosphor-icons/react";
import {
  usunPytanieAkcja,
  zapiszPytanieAkcja,
  type UsunPytanieResult,
  type ZapiszPytanieResult,
} from "@/app/actions/sm";
import type { OpcjaMiesiaca } from "./DodajCzlonka";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

export interface PytanieDoEdycji {
  id: string;
  czlonekId: string | null;
  tresc: string;
  typ: "tekst" | "skala";
  kolejnosc: number;
}

/**
 * Pytanie projektowca: nowe (bez `pytanie`) albo edycja istniejącego.
 * `adresaci` - osoby ze składu, o które można zapytać; pusta wartość to
 * pytanie na koniec, do wszystkich oceniających.
 */
export function PytanieForm({
  projektId,
  pytanie,
  adresaci,
  domyslnaKolejnosc,
  labelledBy,
}: {
  projektId: string;
  pytanie?: PytanieDoEdycji;
  adresaci: OpcjaMiesiaca[];
  domyslnaKolejnosc: number;
  labelledBy?: string;
}) {
  const t = useTranslations("sm");
  const uid = useId();
  const [wynik, setWynik] = useState<ZapiszPytanieResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "okno_otwarte" || wynik.status === "zly_czlonek"
        ? t(`pytania.bledy.${wynik.status}`)
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      aria-labelledby={labelledBy}
      aria-label={labelledBy ? undefined : t("pytania.zmien")}
      className={styles.fields}
      onSubmit={(e) => {
        e.preventDefault();
        const formularz = e.currentTarget;
        const dane = new FormData(formularz);
        startTransition(async () => {
          const r = await zapiszPytanieAkcja(dane);
          setWynik(r);
          if (r.status === "ok" && !pytanie) formularz.reset();
        });
      }}
    >
      <input type="hidden" name="projektId" value={projektId} />
      {pytanie && <input type="hidden" name="id" value={pytanie.id} />}

      <div className={`${styles.field} ${styles.fieldWide}`}>
        <label htmlFor={`${uid}-t`} className={styles.label}>
          {t("pytania.tresc")}
        </label>
        <textarea
          id={`${uid}-t`}
          name="tresc"
          required
          maxLength={200}
          rows={2}
          defaultValue={pytanie?.tresc}
          className={styles.textarea}
        />
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-r`} className={styles.label}>
          {t("pytania.typ")}
        </label>
        <select id={`${uid}-r`} name="typ" defaultValue={pytanie?.typ ?? "tekst"} className={styles.select}>
          <option value="tekst">{t("pytania.typy.tekst")}</option>
          <option value="skala">{t("pytania.typy.skala")}</option>
        </select>
      </div>

      <div className={styles.field}>
        <label htmlFor={`${uid}-k`} className={styles.label}>
          {t("pytania.kolejnosc")}
        </label>
        <input
          id={`${uid}-k`}
          name="kolejnosc"
          type="number"
          inputMode="numeric"
          step={1}
          required
          defaultValue={pytanie?.kolejnosc ?? domyslnaKolejnosc}
          className={styles.input}
        />
      </div>

      <div className={`${styles.field} ${styles.fieldWide}`}>
        <label htmlFor={`${uid}-d`} className={styles.label}>
          {t("pytania.doKogo")}
        </label>
        <select
          id={`${uid}-d`}
          name="czlonekId"
          defaultValue={pytanie?.czlonekId ?? ""}
          aria-describedby={`${uid}-dh`}
          className={styles.select}
        >
          <option value="">{t("pytania.doWszystkich")}</option>
          {adresaci.map((a) => (
            <option key={a.value} value={a.value}>
              {a.label}
            </option>
          ))}
        </select>
        <p id={`${uid}-dh`} className={styles.hint}>
          {t("pytania.doKogoHint")}
        </p>
      </div>

      <div className={`${styles.actions} ${styles.fieldWide}`}>
        <button type="submit" disabled={pending} className={styles.primary}>
          {pytanie ? <FloppyDisk size={18} weight="bold" aria-hidden="true" /> : <Plus size={18} weight="bold" aria-hidden="true" />}
          {pending ? t("pytania.zapisuje") : pytanie ? t("pytania.zapisz") : t("pytania.dodaj")}
        </button>
        <KomunikatAkcji ok={wynik?.status === "ok" ? t("pytania.zapisano") : ""} blad={blad} />
      </div>
    </form>
  );
}

/** Usunięcie pytania - serwer odmówi w trakcie okna ocen. */
export function UsunPytanie({ id, tresc }: { id: string; tresc: string }) {
  const t = useTranslations("sm");
  const [wynik, setWynik] = useState<UsunPytanieResult | null>(null);
  const [pending, startTransition] = useTransition();

  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "nie_udalo_sie"
        ? t("pytania.bledy.nie_udalo_sie")
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <div className={styles.actions}>
      <button
        type="button"
        disabled={pending}
        className={styles.secondary}
        onClick={() => {
          const dane = new FormData();
          dane.set("id", id);
          startTransition(async () => setWynik(await usunPytanieAkcja(dane)));
        }}
      >
        <Trash size={18} weight="bold" aria-hidden="true" />
        {t("pytania.usun")}
        <span className="sr-only">: {tresc}</span>
      </button>
      <KomunikatAkcji ok="" blad={blad} />
    </div>
  );
}
