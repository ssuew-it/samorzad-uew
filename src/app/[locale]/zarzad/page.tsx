import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { TeamPhotoBand } from "@/components/TeamPhotoBand";
import { TERM } from "@/lib/term";
import { ZarzadContent } from "@/components/pages/ZarzadContent";
import { ogMeta } from "@/lib/og";
import { getSkladyData, getZarzadzeniaData } from "@/lib/tresci";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "zarzad" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/zarzad" }),
  };
}

async function ZarzadPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations({ locale, namespace: "zarzad" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const [{ items: orders }, { sklady }] = await Promise.all([getZarzadzeniaData(), getSkladyData()]);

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
      {/* Sesja Zarządu 2026/2027, schody przed budynkiem Z - szeroki kadr bez nóg pierwszego rzędu. */}
      <TeamPhotoBand src="/photos/zarzad/zespol-szeroki.webp" alt={t("heroPhotoAlt")} label={t("bandLabel", { term: TERM })} place={t("bandPlace")} position="50% 50%" />
      <ZarzadContent orders={orders} sklady={sklady} />
    </>
  );
}

export default withPageMessages("/zarzad", ZarzadPage);
