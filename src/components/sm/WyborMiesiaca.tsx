import { Link } from "@/i18n/navigation";
import { nazwaMiesiaca } from "@/lib/sm/kalendarz";
import type { Miesiac } from "@/lib/sm/zasady";
import styles from "./panel.module.css";

/**
 * Wybór miesiąca jako zwykłe odnośniki `?m=YYYY-MM` - bez JS; wybrany
 * oznaczony `aria-current`, a nie samym kolorem (tło + obramowanie).
 */
export function WyborMiesiaca({
  miesiace,
  wybrany,
  sciezka,
  jezyk,
  etykieta,
  podpowiedz,
}: {
  miesiace: readonly Miesiac[];
  wybrany: Miesiac;
  sciezka: string;
  jezyk: "pl" | "en";
  etykieta: string;
  podpowiedz?: string;
}) {
  return (
    <nav aria-labelledby="sm-miesiac">
      <p id="sm-miesiac" className={styles.barLabel}>
        {etykieta}
      </p>
      {podpowiedz && <p className={styles.hint}>{podpowiedz}</p>}
      <ul className={styles.chips}>
        {miesiace.map((m) => (
          <li key={m}>
            <Link href={`${sciezka}?m=${m}`} aria-current={m === wybrany ? "true" : undefined} className={styles.chip}>
              {nazwaMiesiaca(m, jezyk)}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
