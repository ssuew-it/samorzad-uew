import { useLocale, useTranslations } from "next-intl";
import { ArrowDown, ArrowSquareOut, Calculator, CheckCircle } from "@phosphor-icons/react/ssr";
import { Breadcrumbs } from "../Breadcrumbs";
import { type TerminyDyplomowania } from "@/lib/dyplomowanie-terminy";
import { diplomaInfopack, diplomaSources } from "@/lib/living-documents";
import { DyplomOkladka, DyplomGotowosc, DyplomMapa, DyplomTerminy, DyplomJsa, DyplomEgzamin, DyplomKalkulator } from "./DyplomowanieWyspy";

export function DyplomowanieContent({ terminy }: { terminy: TerminyDyplomowania }) {
  const t = useTranslations("diplomaLive");
  // Uczelnia ma osobną, angielską instrukcję APD - na stronie EN linkujemy do niej.
  const locale = useLocale();
  const tc = useTranslations("common");

  return (
    <div className="infopack-rounded">
      <section className="diploma-hero relative overflow-hidden border-b border-white/10 bg-[#091d2a] text-white" aria-labelledby="diploma-title">
        <div className="relative mx-auto max-w-[1200px] px-6 pb-16 pt-[128px] md:pb-20 md:pt-[140px]">
          <div className="diploma-enter diploma-enter-1 diploma-breadcrumbs">
            <Breadcrumbs items={[{ label: tc("home"), href: "/" }, { label: t("breadcrumbs.infopacks"), href: "/infopacki" }, { label: t("heroTitle") }]} />
          </div>
          <div className="mt-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.56fr)] lg:gap-20">
            <div>
              <p className="diploma-enter diploma-enter-2 inline-flex items-center gap-3 text-[0.8125rem] font-semibold text-[#a5e6d5]">{t("heroLabel")}</p>
              <h1 id="diploma-title" className="diploma-enter diploma-enter-3 mt-6 max-w-[12ch] text-balance font-display text-[clamp(2.8rem,6.2vw,5.8rem)] font-semibold leading-[0.94] tracking-[-0.04em]">{t("heroTitle")}</h1>
              <p className="diploma-enter diploma-enter-4 mt-7 max-w-[62ch] text-pretty text-[1.0625rem] leading-[1.75] text-white/75 sm:text-[1.125rem]">{t("heroLead")}</p>
              <a href="#readiness" className="diploma-motion group mt-8 inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#66e5c1] px-6 py-3 font-semibold text-[#09251f] hover:bg-[#a5f2dc]">{t("heroCta")}<ArrowDown size={19} weight="bold" className="transition-transform group-hover:translate-y-1" aria-hidden="true" /></a>
            </div>
            <DyplomOkladka terminy={terminy} />
          </div>
        </div>
      </section>

      <section id="readiness" className="section-padding scroll-mt-20" aria-labelledby="readiness-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.48fr)] lg:items-end lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("readiness.label")}</p><h2 id="readiness-heading" className="mt-4 max-w-[15ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("readiness.heading")}</h2><p className="mt-5 max-w-[67ch] text-pretty text-[1rem] leading-[1.75] text-ink-secondary">{t("readiness.lead")}</p></div><p className="border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary">{t("readiness.privacy")}</p></div>

          <DyplomGotowosc />
        </div>
      </section>

      <section className="border-y border-border-medium bg-[#e9f6f2] py-12 dark:bg-[#102d28]" aria-labelledby="definition-heading"><div className="mx-auto max-w-[1200px] px-6"><div className="grid gap-8 lg:grid-cols-[minmax(0,0.55fr)_minmax(0,1.45fr)] lg:items-center lg:gap-20"><div><p className="font-mono text-[0.75rem] font-semibold uppercase tracking-[0.08em] text-[#14795f] dark:text-[#8ff0d4]">{t("definition.label")}</p><h2 id="definition-heading" className="mt-4 max-w-[12ch] text-balance font-display text-[clamp(2rem,4vw,3.5rem)] font-semibold leading-[1.03] tracking-[-0.035em] text-ink-primary">{t("definition.heading")}</h2></div><div className="grid gap-px bg-[#8db9ad] sm:grid-cols-2"><article className="bg-bg-surface p-6"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d8f6ed] text-[#14795f]"><CheckCircle size={21} weight="duotone" aria-hidden="true" /></span><h3 className="mt-4 text-[0.9375rem] font-semibold text-ink-primary">{t("definition.approval.title")}</h3><p className="mt-3 text-[0.75rem] leading-[1.6] text-ink-secondary">{t("definition.approval.body")}</p></article><article className="bg-bg-surface p-6"><span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#d8f6ed] text-[#14795f]"><CheckCircle size={21} weight="duotone" aria-hidden="true" /></span><h3 className="mt-4 text-[0.9375rem] font-semibold text-ink-primary">{t("definition.grades.title")}</h3><p className="mt-3 text-[0.75rem] leading-[1.6] text-ink-secondary">{t("definition.grades.body")}</p></article></div></div></div></section>

      <section className="section-padding" aria-labelledby="timeline-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.48fr)] lg:items-end lg:gap-20">
            <div>
              <h2 id="timeline-heading" className="max-w-[16ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("timeline.heading")}</h2>
              <p className="mt-5 max-w-[67ch] text-[0.9375rem] leading-[1.75] text-ink-secondary">{t("timeline.lead")}</p>
            </div>
            <p className="border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary">{t("timeline.mapNote")}</p>
          </div>

          <DyplomMapa />
        </div>
      </section>

      <section className="section-padding border-y border-border-medium bg-bg-elevated" aria-labelledby="deadlines-heading"><div className="mx-auto max-w-[1200px]"><DyplomTerminy terminy={terminy} /></div></section>

      <section className="section-padding" aria-labelledby="jsa-heading"><div className="mx-auto max-w-[1200px]"><div className="grid gap-12 lg:grid-cols-[minmax(0,0.62fr)_minmax(0,1.38fr)] lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("jsa.label")}</p><h2 id="jsa-heading" className="mt-4 max-w-[13ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("jsa.heading")}</h2><p className="mt-5 text-[0.875rem] leading-[1.7] text-ink-secondary">{t("jsa.lead")}</p></div><DyplomJsa /></div></div></section>

      <section className="section-padding border-y border-border-medium bg-[#101c32] text-white" aria-labelledby="exam-heading"><div className="mx-auto max-w-[1200px]"><div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(260px,0.48fr)] lg:items-end lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-[#9db8ff]">{t("exam.label")}</p><h2 id="exam-heading" className="mt-4 max-w-[14ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em]">{t("exam.heading")}</h2><p className="mt-5 max-w-[67ch] text-[0.9375rem] leading-[1.75] text-white/75">{t("exam.lead")}</p></div><p className="border-t border-white/20 pt-4 text-[0.8125rem] leading-[1.6] text-white/75">{t("exam.notice")}</p></div><DyplomEgzamin /></div></section>

      <section className="section-padding" aria-labelledby="calculator-heading"><div className="mx-auto max-w-[1200px]"><div className="grid gap-12 lg:grid-cols-[minmax(0,0.58fr)_minmax(0,1.42fr)] lg:gap-20"><div><p className="flex items-center gap-2 font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent"><Calculator size={17} weight="duotone" aria-hidden="true" />{t("calculator.label")}</p><h2 id="calculator-heading" className="mt-4 max-w-[13ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("calculator.heading")}</h2><p className="mt-5 text-[0.875rem] leading-[1.7] text-ink-secondary">{t("calculator.lead")}</p><p className="mt-4 font-mono text-[0.75rem] text-accent">60% + 20% + 20%</p></div><DyplomKalkulator /></div></div></section>

      <section className="section-padding border-t border-border-medium bg-bg-elevated" aria-labelledby="diploma-sources-heading"><div className="mx-auto max-w-[1200px]"><div className="grid gap-10 lg:grid-cols-[minmax(0,0.6fr)_minmax(0,1.4fr)] lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("sources.label")}</p><h2 id="diploma-sources-heading" className="mt-4 max-w-[12ch] text-balance font-display text-[clamp(2.25rem,4.5vw,4rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("sources.heading")}</h2><p className="mt-5 text-[0.875rem] leading-[1.7] text-ink-secondary">{t("sources.lead")}</p></div><div className="grid gap-px bg-border-medium sm:grid-cols-2">{(["studyRegulations", "process", "jsa", "apdGuide"] as const).map((source) => <a key={source} href={source === "apdGuide" && locale === "en" ? diplomaSources.apdGuideEn : diplomaSources[source]} target="_blank" rel="noopener noreferrer" className="diploma-motion group flex min-h-[112px] items-start justify-between gap-5 bg-bg-surface p-5 hover:bg-bg-elevated"><span><span className="block text-[0.875rem] font-semibold text-ink-primary">{t(`sources.links.${source}.title`)}</span><span className="mt-2 block text-[0.75rem] leading-[1.5] text-ink-tertiary">{t(`sources.links.${source}.meta`)}</span></span><ArrowSquareOut size={18} weight="bold" className="shrink-0 text-accent transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" /></a>)}</div></div><div className="mt-8 flex flex-wrap gap-3"><a href={diplomaInfopack} target="_blank" rel="noopener noreferrer" className="diploma-motion inline-flex min-h-12 items-center gap-3 rounded-lg border border-border-medium bg-bg-surface px-5 py-3 text-[0.875rem] font-semibold text-ink-primary hover:bg-bg-elevated">{t("sources.infopack")}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" /></a><a href={diplomaSources.deanOffice} target="_blank" rel="noopener noreferrer" className="diploma-motion inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base hover:bg-accent-dim">{t("sources.deanOffice")}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" /></a></div></div></section>
    </div>
  );
}
