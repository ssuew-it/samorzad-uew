import { getTranslations } from "next-intl/server";
import { terminTekst } from "@/lib/sm/formaty";
import { nazwaMiesiaca, oknoDla, type StanOkna } from "@/lib/sm/kalendarz";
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
 * Przycisk tylko po zamknięciu okna (akcja i tak odrzuci wcześniejsze
 * liczenie) - przed nim zdanie, kiedy wyniki się policzą.
 */
export async function PanelWyniki({
  projektId,
  miesiac,
  wyniki,
  stan,
  jezyk,
  testowa = false,
}: {
  projektId: string;
  miesiac: Miesiac;
  wyniki: Awaited<ReturnType<typeof wynikiPelne>>;
  stan: StanOkna;
  jezyk: "pl" | "en";
  /** Miesiąc rundy testowej - wyniki liczy zamknięcie rundy, nie data. */
  testowa?: boolean;
}) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  const zamkniete = stan === "zamkniete";
  const przelicz = zamkniete ? (
    <PrzeliczMiesiac projektId={projektId} miesiac={miesiac} />
  ) : (
    <p className={smStyles.note}>
      {testowa ? t("wyniki.poZamknieciuTestowej") : t("wyniki.poZamknieciu", { termin: terminTekst(oknoDla(miesiac).zamkniecie, jezyk) })}
    </p>
  );

  if (!wyniki) {
    return (
      <div className={styles.formCard}>
        <p className={styles.lead}>
          <strong className="text-ink-primary">{t("wyniki.niePoliczone", { miesiac: nazwaMiesiaca(miesiac, jezyk) })}</strong>{" "}
          {zamkniete && t("wyniki.niePoliczoneHint")}
        </p>
        {przelicz}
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
          {zamkniete && <p className={styles.muted}>{t("wyniki.przeliczHint")}</p>}
          {przelicz}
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
