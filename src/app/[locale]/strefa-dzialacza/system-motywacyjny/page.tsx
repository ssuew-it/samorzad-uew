import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowRight, ShieldCheck } from "@phosphor-icons/react/ssr";
import { PageHero } from "@/components/PageHero";
import { MaileTestowe } from "@/components/sm/MaileTestowe";
import { ProjektForm } from "@/components/sm/ProjektForm";
import { Link } from "@/i18n/navigation";
import { withPageMessages } from "@/i18n/page-messages";
import { requireAccess } from "@/lib/access";
import { getDb } from "@/lib/sm/db";
import { SM_PROJEKTOWCY } from "@/lib/sm/dostep";
import { nazwaMiesiaca } from "@/lib/sm/kalendarz";
import { listaProjektow } from "@/lib/sm/repo-projekty";
import smStyles from "@/components/sm/sm.module.css";
import styles from "@/components/sm/panel.module.css";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sm" });
  return { title: t("panel.metaTitle"), description: t("panel.metaDesc"), robots: { index: false, follow: false } };
}

/**
 * Panel projektowca - lista projektów systemu motywacyjnego i zakładanie
 * nowego. Tylko rola `projekty` albo superadmin (reszta wraca do Strefy);
 * każda zmiana idzie przez akcję serwera, która sprawdza rolę jeszcze raz.
 */
async function PanelPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const access = await requireAccess(locale, SM_PROJEKTOWCY);
  const jezyk = locale === "en" ? "en" : "pl";

  const t = await getTranslations({ locale, namespace: "sm" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });
  const db = await getDb();
  const projekty = db ? await listaProjektow(db) : [];

  return (
    <>
      <PageHero
        title={t("panel.heroTitle")}
        lead={t("panel.heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: ts("metaTitle"), href: "/strefa-dzialacza" },
          { label: t("panel.heroTitle") },
        ]}
      />
      <section className="section-padding" aria-labelledby="sm-projekty">
        <div className={smStyles.layout}>
          <div>
            <h2 id="sm-projekty" className={smStyles.listHeading}>
              {t("panel.listaHeading")}
            </h2>
            {!db ? (
              <p className={smStyles.empty}>{t("notConfigured")}</p>
            ) : projekty.length === 0 ? (
              <p className={smStyles.empty}>{t("panel.listaPusto")}</p>
            ) : (
              <ul className={smStyles.projects}>
                {projekty.map((p) => (
                  <li key={p.id} className={smStyles.project}>
                    <div>
                      <Link href={`/strefa-dzialacza/system-motywacyjny/${p.id}`} className={smStyles.projectName}>
                        {p.nazwa}
                      </Link>
                      <p className={smStyles.projectMeta}>
                        {t("panel.listaMeta", {
                          skala: t(`skale.${p.skala}`),
                          od: nazwaMiesiaca(p.startMiesiac, jezyk),
                          do: nazwaMiesiaca(p.finalMiesiac, jezyk),
                        })}
                        {p.startWPolowie && ` · ${t("panel.startWPolowie")}`}
                      </p>
                    </div>
                    <ArrowRight size={20} weight="bold" aria-hidden="true" className="hidden text-accent sm:block" />
                  </li>
                ))}
              </ul>
            )}
          </div>

          <aside className={styles.side}>
            {db && (
              <div className={styles.formCard}>
                <h2 id="sm-nowy-projekt" className={styles.formTitle}>
                  {t("panel.nowyProjekt")}
                </h2>
                <ProjektForm labelledBy="sm-nowy-projekt" />
              </div>
            )}
            {db && (
              <div className={styles.formCard}>
                <h2 className={styles.formTitle}>{t("maileTestowe.heading")}</h2>
                <MaileTestowe />
              </div>
            )}
            <p className={smStyles.note}>
              <ShieldCheck size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
              <span>
                {t("panel.mnoznikiOpis")}
                {access.isSuperadmin && (
                  <>
                    {" "}
                    <Link href="/strefa-dzialacza/system-motywacyjny/mnozniki" className="font-semibold text-accent underline underline-offset-4">
                      {t("panel.mnoznikiLink")}
                    </Link>
                  </>
                )}
              </span>
            </p>
          </aside>
        </div>
      </section>
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/system-motywacyjny", PanelPage);
