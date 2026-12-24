import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { RekrutacjaContent } from "@/components/pages/RekrutacjaContent";
import { ogMeta } from "@/lib/og";
import { getRekrutacjeData, getSkladyData } from "@/lib/tresci";
import { todayInWarsaw } from "@/lib/russ";
import { osobaOd } from "@/lib/sklady";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "rekrutacja" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/rekrutacja" }),
  };
}

async function RekrutacjaPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "rekrutacja" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const [{ items }, { sklady }] = await Promise.all([getRekrutacjeData(), getSkladyData()]);

  return (
    <>
      <PageHero
        photo={{ src: "/photos/rekrutacja/zespol-sala.webp", alt: t("heroPhotoAlt") }}
        title={t("heroTitle")}
        lead={t("heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: t("heroTitle") },
        ]}
      />
      <RekrutacjaContent items={items} serverToday={todayInWarsaw()} projectsLead={osobaOd(sklady, "projects")} hrLead={osobaOd(sklady, "hr")} />
    </>
  );
}

export default withPageMessages("/rekrutacja", RekrutacjaPage);
