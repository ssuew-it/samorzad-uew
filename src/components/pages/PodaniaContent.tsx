import { useTranslations } from "next-intl";
import { ArrowDown, ArrowSquareOut, FileText, Info, WarningCircle } from "@phosphor-icons/react/ssr";
import { Breadcrumbs } from "../Breadcrumbs";
import { InfopackSourceVisual } from "../InfopackCover";
import { applicationsCircularReference, applicationsInfopack, studyRegulationSource } from "@/lib/living-documents";
import { PodaniaKompas } from "./PodaniaWyspy";

export function PodaniaContent() {
  const t = useTranslations("applicationsLive");
  const tc = useTranslations("common");

  return (
    <>
      <section className="applications-hero relative overflow-hidden border-b border-white/10 bg-[#10294f] text-white" aria-labelledby="applications-title">
        <div className="relative mx-auto max-w-[1200px] px-6 pb-16 pt-[128px] md:pb-20 md:pt-[140px]">
          <div className="applications-enter applications-enter-1 applications-breadcrumbs">
            <Breadcrumbs
              items={[
                { label: tc("home"), href: "/" },
                { label: t("breadcrumbs.infopacks"), href: "/infopacki" },
                { label: t("heroTitle") },
              ]}
            />
          </div>

          <div className="mt-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.62fr)] lg:gap-20">
            <div>
              <p className="applications-enter applications-enter-2 inline-flex items-center gap-3 text-[0.8125rem] font-semibold text-[#ffd46c]">
                {t("heroLabel")}
              </p>
              <h1 id="applications-title" className="applications-enter applications-enter-3 mt-6 max-w-[13ch] text-balance font-display text-[clamp(2.8rem,6.2vw,5.8rem)] font-semibold leading-[0.94] tracking-[-0.04em]">
                {t("heroTitle")}
              </h1>
              <p className="applications-enter applications-enter-4 mt-7 max-w-[62ch] text-pretty text-[1.0625rem] leading-[1.75] text-white/78 sm:text-[1.125rem]">
                {t("heroLead")}
              </p>
              <a href="#kompas" className="applications-motion applications-enter applications-enter-5 group mt-8 inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#ffc23d] px-6 py-3 font-semibold text-[#182033] transition-[background-color,transform] duration-150 hover:bg-[#ffd977] active:scale-[0.98]">
                {t("heroCta")}
                <ArrowDown size={19} weight="bold" className="transition-transform duration-200 group-hover:translate-y-1" aria-hidden="true" />
              </a>
            </div>

            <InfopackSourceVisual
              src="/photos/infopacki/podania-cover.jpg"
              href={applicationsInfopack}
              openLabel={t("source.title")}
              sourceLabel={t("source.label")}
              sourceTitle={t("source.title")}
              details={[
                { label: t("source.casesLabel"), value: "16" },
                { label: t("source.checkedLabel"), value: "13.08.2026" },
                { label: t("source.channelLabel"), value: "USOS" },
              ]}
              className="order-first [&>figcaption]:hidden lg:order-none lg:[&>figcaption]:block"
            />
          </div>
        </div>
      </section>

      <section id="kompas" className="section-padding scroll-mt-20" aria-labelledby="compass-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(290px,0.54fr)] lg:items-end lg:gap-20">
            <div>
              <h2 id="compass-heading" className="max-w-[17ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">
                {t("compass.heading")}
              </h2>
              <p className="mt-5 max-w-[67ch] text-pretty text-[1rem] leading-[1.75] text-ink-secondary">{t("compass.lead")}</p>
            </div>
            <p className="flex items-start gap-3 border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary">
              <Info size={19} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              {t("compass.disclaimer")}
            </p>
          </div>

          <PodaniaKompas />

        </div>
      </section>

      <section className="section-padding border-t border-border-subtle bg-bg-surface" aria-labelledby="applications-sources-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-20">
            <div>
              <FileText size={34} weight="duotone" className="text-accent" aria-hidden="true" />
              <h2 id="applications-sources-heading" className="mt-6 max-w-[15ch] text-balance font-display text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink-primary">
                {t("sources.heading")}
              </h2>
              <p className="mt-5 max-w-[58ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t("sources.lead")}</p>
            </div>

            <ul className="border-y border-border-medium">
              <li className="border-b border-border-subtle">
                <a href={studyRegulationSource.landingPage} target="_blank" rel="noopener noreferrer" className="applications-motion group flex min-h-[92px] items-center justify-between gap-5 px-2 py-4 hover:bg-bg-elevated sm:px-5">
                  <span><span className="block text-[0.875rem] font-semibold text-ink-primary">{t("sources.regulationTitle")}</span><span className="mt-1 block text-[0.75rem] text-ink-tertiary">{t("sources.regulationDesc")}</span></span>
                  <ArrowSquareOut size={19} weight="bold" className="shrink-0 text-accent" aria-hidden="true" />
                </a>
              </li>
              <li className="border-b border-border-subtle">
                <a href={applicationsInfopack} target="_blank" rel="noopener noreferrer" className="applications-motion group flex min-h-[92px] items-center justify-between gap-5 px-2 py-4 hover:bg-bg-elevated sm:px-5">
                  <span><span className="block text-[0.875rem] font-semibold text-ink-primary">{t("sources.infopackTitle")}</span><span className="mt-1 block text-[0.75rem] text-ink-tertiary">{t("sources.infopackDesc")}</span></span>
                  <ArrowSquareOut size={19} weight="bold" className="shrink-0 text-accent" aria-hidden="true" />
                </a>
              </li>
              <li className="flex min-h-[104px] items-start gap-4 px-2 py-5 sm:px-5">
                <WarningCircle size={20} weight="fill" className="mt-0.5 shrink-0 text-[#8b5610] dark:text-[#ffd46c]" aria-hidden="true" />
                <span><span className="block text-[0.875rem] font-semibold text-ink-primary">{applicationsCircularReference.title}</span><span className="mt-1 block text-[0.75rem] leading-[1.6] text-ink-tertiary">{t("sources.circularDesc")}</span></span>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
