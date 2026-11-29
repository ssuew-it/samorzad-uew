import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { PageHero } from "@/components/PageHero";
import { MnoznikForm } from "@/components/sm/MnoznikForm";
import { Link } from "@/i18n/navigation";
import { withPageMessages } from "@/i18n/page-messages";
import { requireAccess } from "@/lib/access";
import { getDb } from "@/lib/sm/db";
import { liczbaMnoznika } from "@/lib/sm/formaty";
import { mnozniki } from "@/lib/sm/repo-wyniki";
import type { Mnoznik } from "@/lib/sm/zasady";
import smStyles from "@/components/sm/sm.module.css";
import styles from "@/components/sm/panel.module.css";

type Props = { params: Promise<{ locale: string }> };

const SKALE: Mnoznik["skala"][] = ["male", "srednie", "wieksze", "duze"];
const GRUPY: Mnoznik["grupa"][] = ["kg", "zarzad", "team"];

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sm" });
  return { title: t("mnozniki.metaTitle"), robots: { index: false, follow: false } };
}

/**
 * Tabela mnożników (skala × grupa) - ustawienie wspólne dla wszystkich
 * projektów, więc tylko dla superadmina (akcja sprawdza to ponownie).
 * Brak wiersza „Zarząd” (małe projekty) = Zarząd dostaje mnożnik Teamu.
 */
async function MnoznikiPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAccess(locale, ["superadmin"]);
  const jezyk = locale === "en" ? "en" : "pl";

  const t = await getTranslations({ locale, namespace: "sm" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });
  const db = await getDb();
  const tabela = db ? await mnozniki(db) : [];

  return (
    <>
      <PageHero
        title={t("mnozniki.heroTitle")}
        lead={t("mnozniki.heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: ts("metaTitle"), href: "/strefa-dzialacza" },
          { label: t("panel.heroTitle"), href: "/strefa-dzialacza/system-motywacyjny" },
          { label: t("mnozniki.heroTitle") },
        ]}
      />
      <div className="section-padding">
        <div className={styles.page}>
          {!db ? (
            <p className={smStyles.empty}>{t("notConfigured")}</p>
          ) : (
            <div className={styles.scales}>
              {SKALE.map((skala) => (
                <section key={skala} className={styles.formCard} aria-labelledby={`mn-${skala}`}>
                  <h2 id={`mn-${skala}`} className={styles.formTitle}>
                    {t(`skale.${skala}`)}
                  </h2>
                  {GRUPY.map((grupa) => {
                    const w = tabela.find((m) => m.skala === skala && m.grupa === grupa);
                    return (
                      <MnoznikForm
                        key={grupa}
                        skala={skala}
                        grupa={grupa}
                        nazwa={`${t(`skale.${skala}`)} - ${t(`mnozniki.grupy.${grupa}`)}`}
                        grupaNazwa={t(`mnozniki.grupy.${grupa}`)}
                        zwykly={w ? liczbaMnoznika(w.zwykly, jezyk) : ""}
                        finalowy={w?.finalowy != null ? liczbaMnoznika(w.finalowy, jezyk) : ""}
                        brakWiersza={!w}
                      />
                    );
                  })}
                </section>
              ))}
            </div>
          )}
          <Link href="/strefa-dzialacza/system-motywacyjny" className={smStyles.back}>
            <ArrowLeft size={16} weight="bold" aria-hidden="true" />
            {t("panel.powrot")}
          </Link>
        </div>
      </div>
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/system-motywacyjny/mnozniki", MnoznikiPage);
