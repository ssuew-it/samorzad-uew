"use client";

import { useId, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { UsersThree } from "@phosphor-icons/react";
import { importujSkladAkcja, type ImportSkladuResult } from "@/app/actions/sm";
import { KomunikatAkcji } from "./KomunikatAkcji";
import styles from "./panel.module.css";

/**
 * Skład wklejony z arkusza - wielu osób naraz. Kolumny jak w podpowiedzi;
 * wiersze z błędami wracają z numerem, poprawne trafiają do składu od razu.
 */
export function ImportSkladu({ projektId, labelledBy }: { projektId: string; labelledBy: string }) {
  const t = useTranslations("sm");
  const uid = useId();
  const [tekst, setTekst] = useState("");
  const [wynik, setWynik] = useState<ImportSkladuResult | null>(null);
  const [pending, startTransition] = useTransition();

  const ok = wynik?.status === "ok" ? wynik : null;
  const blad =
    !wynik || wynik.status === "ok"
      ? ""
      : wynik.status === "zle_dane" || wynik.status === "nie_znaleziono"
        ? t(`import.bledy.${wynik.status}`)
        : t(`bledyWspolne.${wynik.status}`);

  return (
    <form
      aria-labelledby={labelledBy}
      onSubmit={(e) => {
        e.preventDefault();
        const dane = new FormData(e.currentTarget);
        startTransition(async () => {
          const w = await importujSkladAkcja(dane);
          setWynik(w);
          // Zostawiamy w polu tylko wiersze do poprawy - reszta już jest w składzie.
          if (w.status === "ok") {
            const doPoprawy = new Set(w.bledy.map((b) => b.nr));
            setTekst(
              tekst
                .replace(/\r\n?/g, "\n")
                .split("\n")
                .filter((_, i) => doPoprawy.has(i + 1))
                .join("\n"),
            );
          }
        });
      }}
    >
      <input type="hidden" name="projektId" value={projektId} />
      <div className={styles.field}>
        <label htmlFor={`${uid}-s`} className={styles.label}>
          {t("import.pole")}
        </label>
        <p id={`${uid}-h`} className={styles.hint}>
          {t("import.hint")}
        </p>
        <textarea
          id={`${uid}-s`}
          name="sklad"
          rows={6}
          value={tekst}
          onChange={(e) => setTekst(e.target.value)}
          aria-describedby={`${uid}-h`}
          spellCheck={false}
          className={styles.textarea}
          placeholder={"jan.nowak@samorzad.ue.wroc.pl\tJan Nowak\tTeam\tFinanse\t2026-11\t"}
        />
      </div>
      <div className={styles.actions}>
        <button type="submit" disabled={pending || !tekst.trim()} className={styles.primary}>
          <UsersThree size={18} weight="bold" aria-hidden="true" />
          {pending ? t("import.trwa") : t("import.przycisk")}
        </button>
        <KomunikatAkcji ok={ok ? t("import.dodano", { n: ok.dodane }) : ""} blad={blad} />
      </div>
      {ok && ok.bledy.length > 0 && (
        <div role="alert" className={styles.hint}>
          <p className="font-semibold text-ink-primary">{t("import.bledyWierszy", { n: ok.bledy.length })}</p>
          <ul className="mt-1 list-disc pl-5">
            {ok.bledy.map((b) => (
              <li key={b.nr}>{t("import.wiersz", { nr: b.nr, blad: b.blad })}</li>
            ))}
          </ul>
        </div>
      )}
    </form>
  );
}
