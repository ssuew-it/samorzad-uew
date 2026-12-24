import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { OrganizacjeContent, OrganizacjeHeroArt } from "@/components/pages/OrganizacjeContent";
import { ogMeta } from "@/lib/og";
import { getSkladyData } from "@/lib/tresci";
import { osobaOd } from "@/lib/sklady";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "organizacje" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/organizacje-studenckie" }),
  };
}

async function OrganizacjePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "organizacje" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { sklady } = await getSkladyData();

  return (
    <>
      <PageHero
        title={t("heroTitle")}
        lead={t("heroLead")}
        visual={<OrganizacjeHeroArt />}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: t("metaTitle") },
        ]}
      />
      <OrganizacjeContent prLead={osobaOd(sklady, "pr")} />
    </>
  );
}

export default withPageMessages("/organizacje-studenckie", OrganizacjePage);
