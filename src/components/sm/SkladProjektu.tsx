import { getTranslations } from "next-intl/server";
import { nazwaMiesiaca } from "@/lib/sm/kalendarz";
import { porownajCzlonkow, type CzlonekOkres, type Miesiac } from "@/lib/sm/zasady";
import { DodajCzlonka } from "./DodajCzlonka";
import { ImportSkladu } from "./ImportSkladu";
import { UsunCzlonka } from "./UsunCzlonka";
import { ZakonczOkres } from "./ZakonczOkres";
import styles from "./panel.module.css";

/**
 * Skład projektu: wszystkie okresy osób (funkcja, pion, od-do) z końcem
 * okresu do ustawienia w wierszu, a pod tabelą dodanie nowej osoby.
 */
export async function SkladProjektu({
  projektId,
  okresy,
  miesiace,
  jezyk,
}: {
  projektId: string;
  okresy: CzlonekOkres[];
  miesiace: readonly Miesiac[];
  jezyk: "pl" | "en";
}) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  const opcje = miesiace.map((m) => ({ value: m, label: nazwaMiesiaca(m, jezyk) }));
  const wiersze = [...okresy].sort((a, b) => porownajCzlonkow(a, b) || a.odMiesiaca.localeCompare(b.odMiesiaca));
  const ostatni = miesiace.at(-1) ?? "";

  return (
    <>
      {wiersze.length === 0 ? (
        <p className={styles.muted}>{t("sklad.pusto")}</p>
      ) : (
        <div className={styles.tableWrap} role="region" aria-label={t("sklad.tabela")} tabIndex={0}>
          <table className={styles.table}>
            <caption className="sr-only">{t("sklad.tabela")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("sklad.kolumny.osoba")}</th>
                <th scope="col">{t("sklad.kolumny.funkcja")}</th>
                <th scope="col">{t("sklad.kolumny.pion")}</th>
                <th scope="col">{t("sklad.kolumny.okres")}</th>
                <th scope="col">{t("sklad.kolumny.koniec")}</th>
              </tr>
            </thead>
            <tbody>
              {wiersze.map((o) => (
                <tr key={o.id}>
                  <th scope="row">
                    {o.imieNazwisko}
                    <span className={styles.email}>{o.email}</span>
                  </th>
                  <td>{t(`funkcje.${o.funkcja}`)}</td>
                  <td>{o.pion ?? t("wyniki.brak")}</td>
                  <td>
                    {t("panel.okres", {
                      od: nazwaMiesiaca(o.odMiesiaca, jezyk),
                      do: o.doMiesiaca ? nazwaMiesiaca(o.doMiesiaca, jezyk) : t("sklad.doKonca"),
                    })}
                  </td>
                  <td>
                    <ZakonczOkres
                      czlonekId={o.id}
                      osoba={o.imieNazwisko}
                      miesiace={opcje.filter((m) => m.value >= o.odMiesiaca)}
                      domyslny={o.doMiesiaca ?? (ostatni >= o.odMiesiaca ? ostatni : o.odMiesiaca)}
                      maKoniec={o.doMiesiaca !== null}
                    />
                    <UsunCzlonka czlonekId={o.id} osoba={o.imieNazwisko} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div className={styles.formCard}>
        <h3 id="sm-import-skladu" className={styles.formTitle}>
          {t("import.heading")}
        </h3>
        <ImportSkladu projektId={projektId} labelledBy="sm-import-skladu" />
      </div>

      <div className={styles.formCard}>
        <h3 id="sm-dodaj-osobe" className={styles.formTitle}>
          {t("sklad.dodajHeading")}
        </h3>
        <DodajCzlonka projektId={projektId} miesiace={opcje} labelledBy="sm-dodaj-osobe" />
      </div>
    </>
  );
}
