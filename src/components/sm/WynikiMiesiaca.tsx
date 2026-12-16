import type { ReactNode } from "react";
import { getTranslations } from "next-intl/server";
import { liczba2, liczbaKrotka, liczbaMnoznika } from "@/lib/sm/formaty";
import type { WierszWyniku, WynikiProjektu } from "@/lib/sm/repo-wyniki";
import type { Czlonek } from "@/lib/sm/zasady";
import styles from "./panel.module.css";

type Jezyk = "pl" | "en";
type Ton = "blad" | "uwaga" | "info";

/**
 * Wyniki jednego miesiąca jak w arkuszu: tabela (osoba, funkcja, średnia,
 * punkty dodatkowe, mnożnik, wynik, uwagi), pod nią rozwijane oceny
 * z uzasadnieniami, odpowiedziami i wyróżnieniami każdej osoby, komentarze i
 * pytania na koniec. `pelny` (projektowiec, superadmin) - wszystko.
 * Widok koordynatora (KG, Wice; `pelny={false}`, od 15.12.2026): bez tabeli
 * i bez liczb - tylko oceny z uzasadnieniami i tym, kto je wystawił.
 * Komponent serwerowy - do przeglądarki idzie tylko gotowy HTML, bez adresów.
 * `poTabeli` - miejsce zaraz pod tabelą (w panelu: przeliczenie i historia).
 */
export async function WynikiMiesiaca({
  wyniki,
  jezyk,
  pelny,
  poTabeli,
}: {
  wyniki: WynikiProjektu;
  jezyk: Jezyk;
  pelny: boolean;
  poTabeli?: ReactNode;
}) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  const funkcja = (c: Czlonek) => (c.pion ? `${t(`funkcje.${c.funkcja}`)} · ${c.pion}` : t(`funkcje.${c.funkcja}`));
  const kreska = t("wyniki.brak");

  function oznaczenia(w: WierszWyniku): { tekst: string; ton: Ton }[] {
    const lista: { tekst: string; ton: Ton }[] = [];
    if (w.wynik.ukarany) lista.push({ tekst: t("wyniki.kara"), ton: "blad" });
    if (w.wynik.srednia === null) lista.push({ tekst: t("wyniki.nikt"), ton: "blad" });
    const zastepcze = w.oceny.filter((o) => o.zastepcza).length;
    if (zastepcze > 0) lista.push({ tekst: t("wyniki.zastepcze", { n: zastepcze }), ton: "uwaga" });
    if (w.wynik.polowa) lista.push({ tekst: t("wyniki.polowa"), ton: "info" });
    if (w.wynik.mnoznik === null && w.wynik.srednia !== null) lista.push({ tekst: t("wyniki.brakMnoznika"), ton: "blad" });
    return lista;
  }

  return (
    <>
      {pelny && (
        <div className={styles.tableWrap} role="region" aria-label={t("wyniki.tabela")} tabIndex={0}>
          <table className={styles.table}>
            <caption className="sr-only">{t("wyniki.tabela")}</caption>
            <thead>
              <tr>
                <th scope="col">{t("wyniki.kolumny.osoba")}</th>
                <th scope="col">{t("wyniki.kolumny.funkcja")}</th>
                <th scope="col" className={styles.num}>
                  {t("wyniki.kolumny.srednia")}
                </th>
                <th scope="col" className={styles.num}>
                  {t("wyniki.kolumny.punkty")}
                </th>
                <th scope="col" className={styles.num}>
                  {t("wyniki.kolumny.mnoznik")}
                </th>
                <th scope="col" className={styles.num}>
                  {t("wyniki.kolumny.wynik")}
                </th>
                <th scope="col">{t("wyniki.kolumny.uwagi")}</th>
              </tr>
            </thead>
            <tbody>
              {wyniki.wiersze.map((w) => {
                const uwagi = oznaczenia(w);
                return (
                  <tr key={w.czlonek.id}>
                    <th scope="row">{w.czlonek.imieNazwisko}</th>
                    <td>{funkcja(w.czlonek)}</td>
                    <td className={styles.num}>{w.wynik.srednia === null ? kreska : liczba2(w.wynik.srednia, jezyk)}</td>
                    <td className={styles.num}>{liczbaKrotka(w.wynik.punktyDodatkowe, jezyk)}</td>
                    <td className={styles.num}>{w.wynik.mnoznik === null ? kreska : liczbaMnoznika(w.wynik.mnoznik, jezyk)}</td>
                    <td className={`${styles.num} ${styles.result}`}>{w.wynik.wynik === null ? kreska : liczba2(w.wynik.wynik, jezyk)}</td>
                    <td>
                      {uwagi.length > 0 && (
                        <ul className={styles.marks}>
                          {uwagi.map((u) => (
                            <li key={u.tekst} className={styles.mark} data-ton={u.ton}>
                              {u.tekst}
                            </li>
                          ))}
                        </ul>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {pelny && poTabeli}

      <h3 className={styles.subheading}>{t(pelny ? "wyniki.szczegolyHeading" : "wyniki.szczegolyHeadingKoordynator")}</h3>
      <p className={styles.muted}>{t(pelny ? "wyniki.szczegolyLead" : "wyniki.szczegolyLeadKoordynator")}</p>
      <ul className={styles.detailsList}>
        {wyniki.wiersze.map((w) => (
          <li key={w.czlonek.id}>
            <details className={styles.details}>
              <summary className={styles.summary}>
                {w.czlonek.imieNazwisko}
                <span className={styles.summaryMeta}>{t("wyniki.szczegolyOceny", { n: w.oceny.length })}</span>
              </summary>
              <div className={styles.detailsBody}>
                {w.oceny.length === 0 ? (
                  <p className={styles.muted}>{t("wyniki.brakOcen")}</p>
                ) : (
                  <ul className={styles.ratings}>
                    {w.oceny.map((o, i) => (
                      <li key={i} className={styles.rating}>
                        <span className={styles.score}>
                          <span className="sr-only">{t("wyniki.ocena")}: </span>
                          {o.ocena}
                        </span>
                        <div className={styles.ratingWho}>
                          {o.od && (
                            <span>
                              {o.od.imieNazwisko} <span className={styles.summaryMeta}>{funkcja(o.od)}</span>
                            </span>
                          )}
                          {o.zastepcza && (
                            <span className={styles.mark} data-ton="uwaga">
                              {t("wyniki.zastepcza")}
                            </span>
                          )}
                        </div>
                        {!o.zastepcza && (
                          <p className={styles.ratingText} data-pusto={o.uzasadnienie ? undefined : ""}>
                            {o.uzasadnienie || t("wyniki.bezUzasadnienia")}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
                {w.odpowiedzi.length > 0 && (
                  <div>
                    <h4 className={styles.barLabel}>{t("wyniki.odpowiedzi")}</h4>
                    <PytaniaIOdpowiedzi lista={w.odpowiedzi} pelny={pelny} />
                  </div>
                )}
                {w.wyroznienia.length > 0 && (
                  <div>
                    <h4 className={styles.barLabel}>{t("wyniki.wyroznienia")}</h4>
                    <ul className={styles.qaAnswers}>
                      {w.wyroznienia.map((x, i) => (
                        <li key={i}>
                          <p className={styles.ratingText} data-pusto={x.uzasadnienie ? undefined : ""}>
                            {x.uzasadnienie || t("wyniki.bezUzasadnienia")}
                          </p>
                          {x.od && <p className={styles.summaryMeta}>{x.od.imieNazwisko}</p>}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </details>
          </li>
        ))}
      </ul>

      {pelny && (
        <>
          <h3 className={styles.subheading}>{t("wyniki.komentarze")}</h3>
          {wyniki.komentarze.length === 0 ? (
            <p className={styles.muted}>{t("wyniki.komentarzePusto")}</p>
          ) : (
            <ul className={styles.qa}>
              {wyniki.komentarze.map((k, i) => (
                <li key={i}>
                  <p className={styles.ratingText}>{k.tekst}</p>
                  {pelny && k.od && <p className={styles.summaryMeta}>{k.od.imieNazwisko}</p>}
                </li>
              ))}
            </ul>
          )}

          <h3 className={styles.subheading}>{t("wyniki.sondaz")}</h3>
          {wyniki.sondaz.length === 0 ? (
            <p className={styles.muted}>{t("wyniki.sondazPusto")}</p>
          ) : (
            <PytaniaIOdpowiedzi lista={wyniki.sondaz} pelny={pelny} />
          )}
        </>
      )}
    </>
  );
}

/** Odpowiedzi pogrupowane po treści pytania, w kolejności pierwszego wystąpienia. */
function PytaniaIOdpowiedzi({
  lista,
  pelny,
}: {
  lista: { pytanie: string; odpowiedz: string; od: Czlonek | null }[];
  pelny: boolean;
}) {
  const grupy = new Map<string, { odpowiedz: string; od: Czlonek | null }[]>();
  for (const o of lista) {
    const g = grupy.get(o.pytanie);
    if (g) g.push(o);
    else grupy.set(o.pytanie, [o]);
  }
  return (
    <ul className={styles.qa}>
      {[...grupy].map(([pytanie, odpowiedzi]) => (
        <li key={pytanie}>
          <p className={styles.qaQuestion}>{pytanie}</p>
          <ul className={styles.qaAnswers}>
            {odpowiedzi.map((o, i) => (
              <li key={i}>
                <p className={styles.ratingText}>{o.odpowiedz}</p>
                {pelny && o.od && <p className={styles.summaryMeta}>{o.od.imieNazwisko}</p>}
              </li>
            ))}
          </ul>
        </li>
      ))}
    </ul>
  );
}
