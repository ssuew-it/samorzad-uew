import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { dzienMiesiacTekst, terminTekst } from "@/lib/sm/formaty";
import { nazwaMiesiaca, oknoDla, stanOknaDla } from "@/lib/sm/kalendarz";
import { kogoOcenia, porownajCzlonkow, type Czlonek, type Miesiac } from "@/lib/sm/zasady";
import styles from "./panel.module.css";

/**
 * Status okna ocen za miesiąc: kiedy okno trwa i kto oddał formularz.
 * Osoby bez nikogo do oceny w tym miesiącu nie wliczają się do sumy.
 *
 * `akcjaPrzypomnienia` - miejsce na przycisk „Przypomnij teraz” (Task 9,
 * wysyłka maili); pokazywane wyłącznie, gdy okno jest otwarte.
 */
export async function StatusOkna({
  status,
  miesiac,
  now,
  jezyk,
  akcjaPrzypomnienia,
  testowa,
}: {
  status: { czlonek: Czlonek; oddano: boolean; wyslano: Date | null }[];
  miesiac: Miesiac;
  now: Date;
  jezyk: "pl" | "en";
  akcjaPrzypomnienia?: ReactNode;
  /** Runda testowa za ten miesiąc (runda-testowa.ts) - jej stan zastępuje kalendarz. */
  testowa?: { zamknieta: boolean };
}) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  const stan = testowa ? (testowa.zamknieta ? "zamkniete" : "otwarte") : stanOknaDla(miesiac, now);
  const { otwarcie, zamkniecie } = oknoDla(miesiac);
  const nazwa = nazwaMiesiaca(miesiac, jezyk);

  const aktywni = status.map((s) => s.czlonek);
  const wiersze = status
    .map((s) => ({ ...s, ocenia: kogoOcenia(s.czlonek, aktywni).length > 0 }))
    .sort((a, b) => porownajCzlonkow(a.czlonek, b.czlonek));
  const oceniajacy = wiersze.filter((w) => w.ocenia);

  const zdanie = testowa
    ? t(testowa.zamknieta ? "status.testZamknieta" : "status.testOtwarta", { miesiac: nazwa })
    : stan === "przed"
      ? t("status.przed", { miesiac: nazwa, data: dzienMiesiacTekst(otwarcie, jezyk) })
      : stan === "otwarte"
        ? t("status.otwarte", { miesiac: nazwa, termin: terminTekst(zamkniecie, jezyk) })
        : t("status.zamkniete", { miesiac: nazwa, termin: terminTekst(zamkniecie, jezyk) });

  return (
    <>
      <div className={styles.windowLine}>
        <div>
          <p className={styles.lead}>{zdanie}</p>
          {wiersze.length > 0 && (
            <p className={styles.barLabel}>
              {t("status.suma", { oddane: oceniajacy.filter((w) => w.oddano).length, wszyscy: oceniajacy.length })}
            </p>
          )}
        </div>
        {stan === "otwarte" && akcjaPrzypomnienia}
      </div>
      {wiersze.length === 0 ? (
        <p className={styles.muted}>{t("status.pusto")}</p>
      ) : (
        <ul className={styles.statusList}>
          {wiersze.map((w) => {
            const klucz = !w.ocenia ? "nikogo" : w.oddano ? "oddane" : "nieOddane";
            return (
              <li key={w.czlonek.id} className={styles.statusItem} data-stan={klucz}>
                <span className={styles.statusWho}>
                  {w.czlonek.imieNazwisko} <span>· {t(`funkcje.${w.czlonek.funkcja}`)}</span>
                </span>
                <span className={styles.statusState}>
                  {klucz === "oddane" && w.wyslano
                    ? t("status.oddane", { kiedy: terminTekst(w.wyslano, jezyk) })
                    : t(`status.${klucz}`)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
