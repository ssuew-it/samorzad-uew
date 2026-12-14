import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ChartBar, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { PageHero } from "@/components/PageHero";
import { Link } from "@/i18n/navigation";
import { withPageMessages } from "@/i18n/page-messages";
import { requireAccess } from "@/lib/access";
import { ogMeta } from "@/lib/og";
import { getDb, smNow } from "@/lib/sm/db";
import { jestProjektowcem } from "@/lib/sm/dostep";
import { dzienMiesiacTekst, nastepneOtwarcie, terminTekst } from "@/lib/sm/formaty";
import { biezaceOkno, nazwaMiesiaca, oknoDla } from "@/lib/sm/kalendarz";
import { projektyDoOceny } from "@/lib/sm/repo-oceny";
import { widziWyniki } from "@/lib/sm/zasady";
import styles from "@/components/sm/sm.module.css";
import panelStyles from "@/components/sm/panel.module.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sm" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    robots: { index: false, follow: false },
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/strefa-dzialacza/oceny" }),
  };
}

/**
 * Oceny miesięczne - lista projektów, w których zalogowana osoba ocenia
 * w bieżącym oknie (albo w ostatnim, już zamkniętym). Dane wyłącznie po
 * sprawdzeniu sesji; strona jest dynamiczna (ciasteczko sesji), więc nie
 * trafia do CDN.
 */
async function OcenyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const access = await requireAccess(locale);
  const jezyk = locale === "en" ? "en" : "pl";

  const t = await getTranslations({ locale, namespace: "sm" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });

  return (
    <>
      <PageHero
        title={t("heroTitle")}
        lead={t("heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: ts("metaTitle"), href: "/strefa-dzialacza" },
          { label: t("metaTitle") },
        ]}
      />
      <section className="section-padding" aria-labelledby="sm-lista">
        <div className={styles.layout}>
          <div>
            <h2 id="sm-lista" className={styles.listHeading}>
              {t("lista.heading")}
            </h2>
            <Lista email={access.session.email} jezyk={jezyk} />
          </div>
          <aside className={styles.aside}>
            {/* Projektowiec zarządza projektami na osobnej stronie - bez tego
                linku z „Ocen” nic nie prowadziło do panelu. */}
            {jestProjektowcem(access) && (
              <div className={styles.note}>
                <div>
                  <p className="font-semibold text-ink-primary">{t("lista.panelHeading")}</p>
                  <p className="mt-1">{t("lista.panelText")}</p>
                  <Link href="/strefa-dzialacza/system-motywacyjny" className={`${styles.back} mt-3`}>
                    {t("lista.panelLink")}
                    <ArrowRight size={16} weight="bold" aria-hidden="true" />
                  </Link>
                </div>
              </div>
            )}
            <p className={styles.note}>
              <ShieldCheck size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
              {t("privacy")}
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}

async function Lista({ email, jezyk }: { email: string; jezyk: "pl" | "en" }) {
  const t = await getTranslations({ locale: jezyk, namespace: "sm" });
  const db = await getDb();
  if (!db) return <p className={styles.empty}>{t("notConfigured")}</p>;

  const now = await smNow();
  const { miesiac, otwarte } = biezaceOkno(now);
  // Każdy projekt ma własne okno: prawdziwe albo rundy testowej (okno-projektu.ts).
  const projekty = await projektyDoOceny(db, email, now);
  const nazwa = nazwaMiesiaca(miesiac, jezyk);
  const termin = terminTekst(oknoDla(miesiac).zamkniecie, jezyk);

  return (
    <>
      <p className={styles.window}>
        {otwarte
          ? t("lista.oknoOtwarte", { miesiac: nazwa, termin })
          : t("lista.oknoZamkniete", { data: dzienMiesiacTekst(nastepneOtwarcie(miesiac), jezyk) })}
      </p>
      {projekty.length === 0 ? (
        <p className={styles.empty}>{t("lista.pusto")}</p>
      ) : (
        <ul className={styles.projects}>
          {projekty.map(({ projekt, ja, oddano, okno }) => {
            const stan = oddano ? "oddane" : okno.otwarte ? "doOddania" : "nieOddane";
            const nazwaOkna = nazwaMiesiaca(okno.miesiac, jezyk);
            const meta = okno.testowa
              ? t("test.meta", { miesiac: nazwaOkna })
              : t("lista.meta", { miesiac: nazwaOkna, termin: okno.zamkniecie ? terminTekst(okno.zamkniecie, jezyk) : termin });
            return (
              <li key={projekt.id} className={styles.project} data-stan={stan}>
                <div>
                  <Link href={`/strefa-dzialacza/oceny/${projekt.id}`} className={styles.projectName}>
                    {projekt.nazwa}
                  </Link>
                  <p className={styles.projectMeta}>{meta}</p>
                  {/* Wyniki projektu widzą tylko jego KG i Wicekoordynator (strona i tak sprawdza to sama). */}
                  {widziWyniki(ja.funkcja) && (
                    <Link href={`/strefa-dzialacza/oceny/${projekt.id}/wyniki`} className={`${styles.back} ${panelStyles.overLink}`}>
                      <ChartBar size={16} weight="bold" aria-hidden="true" />
                      {t("kg.link")}
                      <span className="sr-only"> {projekt.nazwa}</span>
                    </Link>
                  )}
                </div>
                <span className={styles.badge}>
                  {okno.testowa ? `${t("test.plakietka")} · ` : ""}
                  {t(`lista.stan.${stan}`)}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/oceny", OcenyPage);
