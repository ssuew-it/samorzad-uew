import { getTranslations } from "next-intl/server";
import { kogoOcenia, porownajCzlonkow, type Czlonek } from "@/lib/sm/zasady";
import styles from "./panel.module.css";

/**
 * Kto kogo ocenia w wybranym miesiącu - ta sama reguła (`kogoOcenia`), która
 * buduje formularze i liczy wyniki. Osoba, której nikt nie ocenia (np. Team
 * w pionie bez CZ), dostaje ostrzeżenie - bez oceniających nie będzie miała
 * wyniku. Oceniający z zewnątrz z założenia nie jest oceniany.
 */
export async function PodgladMacierzy({ aktywni, jezyk }: { aktywni: Czlonek[]; jezyk: "pl" | "en" }) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  if (aktywni.length === 0) return <p className="m-0 text-ink-secondary">{t("macierz.pusto")}</p>;

  const osoby = [...aktywni].sort(porownajCzlonkow);
  const ocenia = new Map(osoby.map((o) => [o.id, kogoOcenia(o, aktywni)]));
  const imiona = (lista: Czlonek[]) => (lista.length === 0 ? t("macierz.nikogo") : lista.map((c) => c.imieNazwisko).join(", "));

  return (
    <ul className={styles.cards}>
      {osoby.map((o) => {
        const oceniajacy = osoby.filter((r) => ocenia.get(r.id)?.some((d) => d.id === o.id));
        const zewnetrzny = o.funkcja === "zewnetrzny";
        const brak = !zewnetrzny && oceniajacy.length === 0;
        const idNaglowka = `macierz-${o.id}`;
        return (
          <li key={o.id}>
            <article className={styles.card} data-blad={brak || undefined} aria-labelledby={idNaglowka}>
              <h3 id={idNaglowka} className={styles.cardName}>
                {o.imieNazwisko}
              </h3>
              <p className={styles.cardRole}>
                {t(`funkcje.${o.funkcja}`)}
                {o.pion && ` · ${t("macierz.pion", { pion: o.pion })}`}
              </p>
              <dl className={styles.cardFacts}>
                <div>
                  <dt>{t("macierz.ocenia")}</dt>
                  <dd>{imiona(ocenia.get(o.id) ?? [])}</dd>
                </div>
                {!zewnetrzny && (
                  <div>
                    <dt>{t("macierz.oceniaja")}</dt>
                    <dd>{imiona(oceniajacy)}</dd>
                  </div>
                )}
              </dl>
              {zewnetrzny && <p className={styles.muted}>{t("macierz.zewnetrzny")}</p>}
              {brak && <p className={styles.warning}>{t("macierz.nikt")}</p>}
            </article>
          </li>
        );
      })}
    </ul>
  );
}
