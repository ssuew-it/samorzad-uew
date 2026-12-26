import { useTranslations } from "next-intl";
import { ArrowDown, ArrowSquareOut, Info } from "@phosphor-icons/react/ssr";
import { Breadcrumbs } from "../Breadcrumbs";
import { InfopackSourceVisual } from "../InfopackCover";
import { usosInfopack, usosSources } from "@/lib/living-documents";
import { UsosNawigator } from "./UsosWyspy";

export function UsosContent() {
  const t = useTranslations("usosLive");
  const tc = useTranslations("common");

  return (
    <div className="infopack-rounded">
      <section className="usos-hero relative overflow-hidden border-b border-white/10 bg-[#071f47] text-white" aria-labelledby="usos-title">
        <div className="relative mx-auto max-w-[1200px] px-6 pb-16 pt-[128px] md:pb-20 md:pt-[140px]">
          <div className="usos-enter usos-enter-1 usos-breadcrumbs">
            <Breadcrumbs items={[{ label: tc("home"), href: "/" }, { label: t("breadcrumbs.infopacks"), href: "/infopacki" }, { label: t("heroTitle") }]} />
          </div>
          <div className="mt-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.6fr)] lg:gap-20">
            <div>
              <p className="usos-enter usos-enter-2 inline-flex items-center gap-3 text-[0.8125rem] font-semibold text-[#84d9ff]">
                {t("heroLabel")}
              </p>
              <h1 id="usos-title" className="usos-enter usos-enter-3 mt-6 max-w-[13ch] text-balance font-display text-[clamp(2.8rem,6.2vw,5.8rem)] font-semibold leading-[0.94] tracking-[-0.04em]">{t("heroTitle")}</h1>
              <p className="usos-enter usos-enter-4 mt-7 max-w-[62ch] text-pretty text-[1.0625rem] leading-[1.75] text-white/76 sm:text-[1.125rem]">{t("heroLead")}</p>
              <div className="usos-enter usos-enter-5 mt-8 flex flex-wrap gap-3">
                <a href="#navigator" className="usos-motion group inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#37c2ff] px-6 py-3 font-semibold text-[#071f47] hover:bg-[#8edfff]">
                  {t("heroCta")}<ArrowDown size={19} weight="bold" className="transition-transform group-hover:translate-y-1" aria-hidden="true" />
                </a>
                <a href={usosSources.system} target="_blank" rel="noopener noreferrer" className="usos-motion inline-flex min-h-12 items-center gap-3 rounded-lg border border-white/30 px-6 py-3 font-semibold text-white hover:bg-white/10">
                  {t("openUsos")}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" />
                </a>
              </div>
            </div>
            <InfopackSourceVisual
              src="/photos/infopacki/usos-cover.jpg"
              href={usosInfopack}
              openLabel={t("source.title")}
              sourceLabel={t("source.label")}
              sourceTitle={t("source.title")}
              details={[
                { label: t("source.tasks"), value: "14" },
                { label: t("source.areas"), value: "4" },
                { label: t("source.checked"), value: "13.08.2026" },
              ]}
              className="order-first [&>figcaption]:hidden lg:order-none lg:[&>figcaption]:block"
            />
          </div>
        </div>
      </section>

      <section id="navigator" className="section-padding scroll-mt-20" aria-labelledby="usos-nav-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(290px,0.54fr)] lg:items-end lg:gap-20">
            <div><h2 id="usos-nav-heading" className="max-w-[17ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("navigator.heading")}</h2><p className="mt-5 max-w-[67ch] text-pretty text-[1rem] leading-[1.75] text-ink-secondary">{t("navigator.lead")}</p></div>
            <p className="flex items-start gap-3 border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary"><Info size={19} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t("navigator.disclaimer")}</p>
          </div>

          <UsosNawigator />

        </div>
      </section>
    </div>
  );
}
