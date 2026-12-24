import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { FiliaContent } from "@/components/pages/FiliaContent";
import { ogMeta } from "@/lib/og";
import { getSkladyData } from "@/lib/tresci";
import { osobaOd } from "@/lib/sklady";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "filia" });
  return {
    title: t("metaTitle"),
    description: t("metaDesc"),
    ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/filia-jelenia-gora" }),
  };
}

// Strona ma własny nagłówek (z portretem osoby od Filii), dlatego bez PageHero.
async function FiliaPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);

  const { sklady } = await getSkladyData();
  return <FiliaContent contact={osobaOd(sklady, "branch")} />;
}

export default withPageMessages("/filia-jelenia-gora", FiliaPage);
