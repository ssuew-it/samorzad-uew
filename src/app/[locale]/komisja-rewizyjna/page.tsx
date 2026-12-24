import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { KomisjaRewizyjnaContent } from "@/components/pages/KomisjaRewizyjnaContent";
import { ogMeta } from "@/lib/og";
import { getSkladyData } from "@/lib/tresci";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "kr" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/komisja-rewizyjna" }),
  };
}

async function KomisjaRewizyjnaPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "kr" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const { sklady } = await getSkladyData();

  return (
    <>
      <PageHero
        title={t("heroTitle")}
        lead={t("heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: t("crumbGov"), href: "/o-nas" },
          { label: t("heroTitle") },
        ]}
      />
      <KomisjaRewizyjnaContent czlonkowie={sklady.audit} />
    </>
  );
}

export default withPageMessages("/komisja-rewizyjna", KomisjaRewizyjnaPage);
