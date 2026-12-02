import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PageHero } from "@/components/PageHero";
import { DeklaracjaKontaktPanel, type DeklaracjaKontaktLabels } from "@/components/strefa/DeklaracjaKontaktPanel";
import { requireAccess } from "@/lib/access";
import { getKontaktDoEdycji } from "@/lib/deklaracja-kontakt-store";
import { canWriteRoles, rolesConnectionString } from "@/lib/roles-store";
import { withPageMessages } from "@/i18n/page-messages";

type Props = { params: Promise<{ locale: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "deklaracjaPanel" });
  return { title: t("metaTitle"), robots: { index: false, follow: false } };
}

/**
 * Osoba kontaktowa z Deklaracji dostępności - tylko dla superadmina. Zapis
 * idzie akcją app/actions/deklaracja.ts, która sprawdza superadmina ponownie.
 * Podpisy formularza przygotowuje serwer, więc do przeglądarki nie trafia
 * cała przestrzeń tekstów.
 */
async function DeklaracjaPanelPage({ params }: Props) {
  const { locale } = await params;
  setRequestLocale(locale);
  await requireAccess(locale, ["superadmin"]);

  const t = await getTranslations({ locale, namespace: "deklaracjaPanel" });
  const td = await getTranslations({ locale, namespace: "deklaracja" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });
  const tc = await getTranslations({ locale, namespace: "common" });

  const kontakt = await getKontaktDoEdycji();
  const canWrite = Boolean(rolesConnectionString()) && canWriteRoles();
  const sekcje = td.raw("sections") as { blocks: { p?: string }[] }[];
  const previewText = sekcje.flatMap((s) => s.blocks).find((b) => b.p?.includes("{phone}"))?.p ?? "";

  const labels: DeklaracjaKontaktLabels = {
    name: t("name"),
    rolePl: t("rolePl"),
    roleEn: t("roleEn"),
    roleEnHint: t("roleEnHint"),
    email: t("email"),
    phone: t("phone"),
    phoneHint: t("phoneHint"),
    preview: t("preview"),
    previewText,
    save: t("save"),
    saving: t("saving"),
    saved: t("saved"),
    errors: {
      name: t("errors.name"),
      role: t("errors.role"),
      email: t("errors.email"),
      phone: t("errors.phone"),
      forbidden: t("errors.forbidden"),
      notConfigured: t("errors.notConfigured"),
      write: t("errors.write"),
    },
  };

  return (
    <>
      <PageHero
        title={t("heroTitle")}
        lead={t("heroLead")}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: ts("metaTitle"), href: "/strefa-dzialacza" },
          { label: t("heroTitle") },
        ]}
      />
      <section className="section-padding" aria-label={t("heroTitle")}>
        <div className="mx-auto max-w-[1200px]">
          {canWrite ? null : (
            <p role="alert" className="mb-8 max-w-[68ch] rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-[0.9375rem] text-ink-primary">
              {t("errors.notConfigured")}
            </p>
          )}
          <DeklaracjaKontaktPanel initial={kontakt} labels={labels} canWrite={canWrite} />
        </div>
      </section>
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/deklaracja", DeklaracjaPanelPage);
