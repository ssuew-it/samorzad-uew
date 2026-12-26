import { useTranslations } from "next-intl";
import { ArrowDown, ArrowSquareOut, BookOpen, Info } from "@phosphor-icons/react/ssr";
import { Breadcrumbs } from "../Breadcrumbs";
import { InfopackSourceVisual } from "../InfopackCover";
import { studyRegulationInfopack, studyRegulationSource } from "@/lib/living-documents";
import { RegulaminTematy } from "./RegulaminStudiowWyspy";

export function RegulaminStudiowContent() {
  const t = useTranslations("studyRegLive");
  const tc = useTranslations("common");

  return (
    <>
      <section
        className="living-regulation-hero relative overflow-hidden border-b border-white/10 bg-[#0a1639] text-white"
        aria-labelledby="study-regulation-title"
      >
        <div className="relative mx-auto max-w-[1200px] px-6 pb-16 pt-[128px] md:pb-20 md:pt-[140px]">
          <div className="living-regulation-enter living-regulation-enter-1 living-regulation-breadcrumbs">
            <Breadcrumbs
              items={[
                { label: tc("home"), href: "/" },
                { label: t("breadcrumbs.infopacks"), href: "/infopacki" },
                { label: t("heroTitle") },
              ]}
            />
          </div>

          <div className="mt-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(350px,0.72fr)] lg:gap-20">
            <div>
              <p className="living-regulation-enter living-regulation-enter-2 inline-flex items-center gap-3 text-[0.8125rem] font-semibold text-[#aebcff]">
                {t("heroLabel")}
              </p>
              <h1
                id="study-regulation-title"
                className="living-regulation-enter living-regulation-enter-3 mt-6 max-w-[15ch] text-balance font-display text-[clamp(2.8rem,6.2vw,5.8rem)] font-semibold leading-[0.94] tracking-[-0.04em]"
              >
                {t("heroTitle")}
              </h1>
              <p className="living-regulation-enter living-regulation-enter-4 mt-7 max-w-[62ch] text-pretty text-[1.0625rem] leading-[1.75] text-white/75 sm:text-[1.125rem]">
                {t("heroLead")}
              </p>
              <a
                href="#tematy"
                className="living-regulation-motion living-regulation-enter living-regulation-enter-5 group mt-8 inline-flex min-h-12 items-center gap-3 rounded-lg bg-white px-6 py-3 font-semibold text-[#0a1740] transition-[background-color,transform] duration-150 hover:bg-[#e9edff] active:scale-[0.98]"
              >
                {t("heroCta")}
                <ArrowDown
                  size={19}
                  weight="bold"
                  className="transition-transform duration-200 group-hover:translate-y-1"
                  aria-hidden="true"
                />
              </a>
            </div>

            <InfopackSourceVisual
              src="/photos/infopacki/regulamin-cover.jpg"
              href={studyRegulationInfopack}
              openLabel={t("source.title")}
              sourceLabel={t("source.label")}
              sourceTitle={t("source.title")}
              details={[
                { label: t("source.versionLabel"), value: t("source.version") },
                { label: t("source.checkedLabel"), value: t("source.checkedDate") },
                { label: t("source.ownerLabel"), value: t("source.owner") },
              ]}
              className="order-first [&>figcaption]:hidden lg:order-none lg:[&>figcaption]:block"
            />
          </div>
        </div>
      </section>

      <section
        id="tematy"
        className="section-padding scroll-mt-20"
        aria-labelledby="topics-heading"
      >
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(290px,0.62fr)] lg:items-end lg:gap-20">
            <div>
              <h2
                id="topics-heading"
                className="max-w-[17ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary"
              >
                {t("navigator.heading")}
              </h2>
              <p className="mt-5 max-w-[65ch] text-pretty text-[1rem] leading-[1.75] text-ink-secondary">
                {t("navigator.lead")}
              </p>
            </div>
            <p className="flex items-start gap-3 border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary">
              <Info size={19} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
              {t("navigator.disclaimer")}
            </p>
          </div>

          <RegulaminTematy />
        </div>
      </section>

      <section className="section-padding border-t border-border-subtle bg-bg-surface" aria-labelledby="sources-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-10 lg:grid-cols-[minmax(0,0.82fr)_minmax(0,1.18fr)] lg:gap-20">
            <div>
              <BookOpen size={34} weight="duotone" className="text-accent" aria-hidden="true" />
              <h2
                id="sources-heading"
                className="mt-6 max-w-[15ch] text-balance font-display text-[clamp(2rem,4vw,3.4rem)] font-semibold leading-[1.05] tracking-[-0.03em] text-ink-primary"
              >
                {t("sources.heading")}
              </h2>
              <p className="mt-5 max-w-[56ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">
                {t("sources.lead")}
              </p>
            </div>

            <ul className="border-y border-border-medium">
              <li className="border-b border-border-subtle">
                <a
                  href={studyRegulationSource.landingPage}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="living-regulation-motion group flex min-h-[92px] items-center justify-between gap-5 px-2 py-4 hover:bg-bg-elevated sm:px-5"
                >
                  <span>
                    <span className="block text-[0.875rem] font-semibold text-ink-primary">{t("sources.bipTitle")}</span>
                    <span className="mt-1 block text-[0.75rem] text-ink-tertiary">{t("sources.bipDesc")}</span>
                  </span>
                  <ArrowSquareOut size={19} weight="bold" className="shrink-0 text-accent" aria-hidden="true" />
                </a>
              </li>
              <li className="border-b border-border-subtle">
                <a
                  href={studyRegulationSource.pdf}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="living-regulation-motion group flex min-h-[92px] items-center justify-between gap-5 px-2 py-4 hover:bg-bg-elevated sm:px-5"
                >
                  <span>
                    <span className="block text-[0.875rem] font-semibold text-ink-primary">{t("sources.pdfTitle")}</span>
                    <span className="mt-1 block text-[0.75rem] text-ink-tertiary">{t("sources.pdfDesc")}</span>
                  </span>
                  <ArrowSquareOut size={19} weight="bold" className="shrink-0 text-accent" aria-hidden="true" />
                </a>
              </li>
              <li>
                <a
                  href={studyRegulationInfopack}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="living-regulation-motion group flex min-h-[92px] items-center justify-between gap-5 px-2 py-4 hover:bg-bg-elevated sm:px-5"
                >
                  <span>
                    <span className="block text-[0.875rem] font-semibold text-ink-primary">{t("sources.infopackTitle")}</span>
                    <span className="mt-1 block text-[0.75rem] text-ink-tertiary">{t("sources.infopackDesc")}</span>
                  </span>
                  <ArrowSquareOut size={19} weight="bold" className="shrink-0 text-accent" aria-hidden="true" />
                </a>
              </li>
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
