import { getTranslations } from "next-intl/server";
import { LockSimple } from "@phosphor-icons/react/ssr";
import type { Pytanie } from "@/lib/sm/repo-projekty";
import { porownajCzlonkow, type CzlonekOkres } from "@/lib/sm/zasady";
import { PytanieForm, UsunPytanie } from "./PytanieForm";
import smStyles from "./sm.module.css";
import styles from "./panel.module.css";

/**
 * Pytania projektowca: do konkretnej osoby albo na koniec (do wszystkich).
 * W trakcie okna ocen projektu lista jest tylko do odczytu - serwer i tak
 * odrzuciłby zmianę („okno_otwarte”), więc formularzy wtedy nie pokazujemy.
 */
export async function PytaniaProjektu({
  projektId,
  pytania,
  okresy,
  blokada,
  jezyk,
}: {
  projektId: string;
  pytania: Pytanie[];
  okresy: CzlonekOkres[];
  /** Gotowe zdanie o blokadzie, gdy okno ocen projektu trwa; inaczej null. */
  blokada: string | null;
  jezyk: "pl" | "en";
}) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });

  // Pytanie wiąże się z okresem w składzie (osoba po awansie ma dwa - z różną
  // funkcją w etykiecie). Bez oceniającego z zewnątrz: jego nikt nie ocenia,
  // więc pytania o niego nikt by nie zobaczył.
  const adresaci = [...okresy]
    .filter((o) => o.funkcja !== "zewnetrzny")
    .sort(porownajCzlonkow)
    .map((o) => ({ value: o.id, label: `${o.imieNazwisko} - ${t(`funkcje.${o.funkcja}`)}` }));
  const nazwaAdresata = (id: string | null) =>
    id === null ? t("pytania.doWszystkich") : t("pytania.oOsobe", { osoba: okresy.find((o) => o.id === id)?.imieNazwisko ?? "?" });
  const nastepna = pytania.reduce((max, p) => Math.max(max, p.kolejnosc), 0) + 1;

  return (
    <>
      {blokada && (
        <p className={smStyles.note}>
          <LockSimple size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
          {blokada}
        </p>
      )}

      {pytania.length === 0 ? (
        <p className={styles.muted}>{t("pytania.pusto")}</p>
      ) : (
        <ul className={styles.questions}>
          {pytania.map((p) => (
            <li key={p.id} className={styles.question}>
              <div>
                <p className={styles.questionText}>{p.tresc}</p>
                <p className={styles.questionMeta}>
                  {t("pytania.meta", { typ: t(`pytania.typy.${p.typ}`), adresat: nazwaAdresata(p.czlonekId), kolejnosc: p.kolejnosc })}
                </p>
              </div>
              {!blokada && (
                <>
                  <details className={styles.edit}>
                    <summary>{t("pytania.zmien")}</summary>
                    <PytanieForm
                      projektId={projektId}
                      pytanie={{ id: p.id, czlonekId: p.czlonekId, tresc: p.tresc, typ: p.typ, kolejnosc: p.kolejnosc }}
                      adresaci={adresaci}
                      domyslnaKolejnosc={p.kolejnosc}
                    />
                  </details>
                  <UsunPytanie id={p.id} tresc={p.tresc} />
                </>
              )}
            </li>
          ))}
        </ul>
      )}

      {!blokada && (
        <div className={styles.formCard}>
          <h3 id="sm-nowe-pytanie" className={styles.formTitle}>
            {t("pytania.noweHeading")}
          </h3>
          <PytanieForm projektId={projektId} adresaci={adresaci} domyslnaKolejnosc={nastepna} labelledBy="sm-nowe-pytanie" />
        </div>
      )}
    </>
  );
}
