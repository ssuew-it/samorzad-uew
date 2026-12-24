import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { NaszeProjektyContent } from "@/components/pages/NaszeProjektyContent";
import { ogMeta } from "@/lib/og";
import { getSkladyData } from "@/lib/tresci";
import { osobaOd } from "@/lib/sklady";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "naszeProjekty" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/nasze-projekty" }),
  };
}

async function NaszeProjektyPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "naszeProjekty" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { sklady } = await getSkladyData();

  return (
    <>
      <PageHero
        title={t("heroTitle")}
        lead={t("heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: t("crumbActivities"), href: "/o-nas" },
          { label: t("heroTitle") },
        ]}
      />
      <NaszeProjektyContent projectsLead={osobaOd(sklady, "projects")} />
    </>
  );
}

export default withPageMessages("/nasze-projekty", NaszeProjektyPage);
