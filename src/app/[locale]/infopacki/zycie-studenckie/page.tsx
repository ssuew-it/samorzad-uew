import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ZycieStudenckieContent } from "@/components/pages/ZycieStudenckieContent";
import { ogMeta } from "@/lib/og";
import { withPageMessages } from "@/i18n/page-messages";
import { withRuch } from "@/i18n/with-ruch";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "studentLifeLive" });
  return { title: t("metaTitle"), description: t("metaDesc"), ...ogMeta(t("metaTitle"), t("ogLabel"), { locale, path: "/infopacki/zycie-studenckie" }) };
}

async function ZycieStudenckiePage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <ZycieStudenckieContent />;
}

export default withPageMessages("/infopacki/zycie-studenckie", withRuch(ZycieStudenckiePage));
