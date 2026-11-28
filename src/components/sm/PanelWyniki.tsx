import { getTranslations } from "next-intl/server";
import { terminTekst } from "@/lib/sm/formaty";
import { nazwaMiesiaca, type StanOkna } from "@/lib/sm/kalendarz";
import type { wynikiPelne } from "@/lib/sm/repo-wyniki";
import type { Miesiac } from "@/lib/sm/zasady";
import { PrzeliczMiesiac } from "./PrzeliczMiesiac";
import { WynikiMiesiaca } from "./WynikiMiesiaca";
import smStyles from "./sm.module.css";
import styles from "./panel.module.css";

/**
 * Sekcja wyników w panelu projektowca: przed policzeniem pusty stan z tym
 * samym przyciskiem „Przelicz miesiąc ponownie” (dopóki nie ma crona, można
 * policzyć ręcznie), po policzeniu pełna tabela, przeliczenie i historia.
 * Gdy okno jeszcze trwa, ostrzega, że brak formularza liczy się jako kara.
 */
export async function PanelWyniki({
  projektId,
  miesiac,
  wyniki,
  stan,
  jezyk,
}: {
  projektId: string;
  miesiac: Miesiac;
  wyniki: Awaited<ReturnType<typeof wynikiPelne>>;
  stan: StanOkna;
  jezyk: "pl" | "en";
}) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  const ostrzezenie = stan !== "zamkniete" && <p className={smStyles.note}>{t("wyniki.oknoTrwa")}</p>;

  if (!wyniki) {
    return (
      <div className={styles.formCard}>
        <p className={styles.lead}>
          <strong className="text-ink-primary">{t("wyniki.niePoliczone", { miesiac: nazwaMiesiaca(miesiac, jezyk) })}</strong>{" "}
          {t("wyniki.niePoliczoneHint")}
        </p>
        {ostrzezenie}
        <PrzeliczMiesiac projektId={projektId} miesiac={miesiac} />
      </div>
    );
  }

  return (
    <WynikiMiesiaca
      wyniki={wyniki}
      jezyk={jezyk}
      pelny
      poTabeli={
        <div className={styles.formCard}>
          <p className={styles.muted}>{t("wyniki.przeliczHint")}</p>
          {ostrzezenie}
          <PrzeliczMiesiac projektId={projektId} miesiac={miesiac} />
          <div>
            <p id="sm-przeliczenia" className={styles.barLabel}>
              {t("wyniki.przeliczenia")}
            </p>
            <ul className={styles.history} aria-labelledby="sm-przeliczenia">
              {wyniki.przeliczenia.map((p, i) => (
                <li key={i}>{t("wyniki.przeliczenie", { kto: p.kto, kiedy: terminTekst(p.kiedy, jezyk) })}</li>
              ))}
            </ul>
          </div>
        </div>
      }
    />
  );
}
