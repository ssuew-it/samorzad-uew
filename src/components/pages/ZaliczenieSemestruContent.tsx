import { useTranslations } from "next-intl";
import { ArrowDown, ArrowSquareOut, CalendarDots, Exam, Info, SealCheck } from "@phosphor-icons/react/ssr";
import { Breadcrumbs } from "../Breadcrumbs";
import { InfopackSourceVisual } from "../InfopackCover";
import { semesterInfopack, semesterSources, studyRegulationPage } from "@/lib/living-documents";
import { SemestrDecyzja, SemestrKalkulator } from "./ZaliczenieSemestruWyspy";

export function ZaliczenieSemestruContent() {
  const t = useTranslations("semesterLive");
  const tc = useTranslations("common");

  return (
    <>
      <section className="semester-hero relative overflow-hidden border-b border-white/10 bg-[#081d3b] text-white" aria-labelledby="semester-title">
        <div className="relative mx-auto max-w-[1200px] px-6 pb-16 pt-[128px] md:pb-20 md:pt-[140px]">
          <div className="semester-enter semester-enter-1 semester-breadcrumbs">
            <Breadcrumbs items={[{ label: tc("home"), href: "/" }, { label: t("breadcrumbs.infopacks"), href: "/infopacki" }, { label: t("heroTitle") }]} />
          </div>
          <div className="mt-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.58fr)] lg:gap-20">
            <div>
              <p className="semester-enter semester-enter-2 inline-flex items-center gap-3 text-[0.8125rem] font-semibold text-[#a7dbff]">{t("heroLabel")}</p>
              <h1 id="semester-title" className="semester-enter semester-enter-3 mt-6 max-w-[12ch] text-balance font-display text-[clamp(2.8rem,6.2vw,5.8rem)] font-semibold leading-[0.94] tracking-[-0.04em]">{t("heroTitle")}</h1>
              <p className="semester-enter semester-enter-4 mt-7 max-w-[62ch] text-pretty text-[1.0625rem] leading-[1.75] text-white/76 sm:text-[1.125rem]">{t("heroLead")}</p>
              <a href="#decision" className="semester-motion group mt-8 inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#ffc23d] px-6 py-3 font-semibold text-[#241900] hover:bg-[#ffdc82]">{t("heroCta")}<ArrowDown size={19} weight="bold" className="transition-transform group-hover:translate-y-1" aria-hidden="true" /></a>
            </div>
            <InfopackSourceVisual
              src="/photos/infopacki/semestr-cover.jpg"
              href={semesterInfopack}
              openLabel={t("source.title")}
              sourceLabel={t("source.label")}
              sourceTitle={t("source.title")}
              details={[
                { label: t("source.chapters"), value: "11" },
                { label: t("source.states"), value: "5" },
                { label: t("source.checked"), value: "13.08.2026" },
              ]}
              className="order-first [&>figcaption]:hidden lg:order-none lg:[&>figcaption]:block"
            />
          </div>
        </div>
      </section>

      <section className="border-b border-border-medium bg-bg-surface" aria-labelledby="deadline-heading">
        <div className="mx-auto max-w-[1200px] px-6 py-9">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("deadlines.label")}</p><h2 id="deadline-heading" className="mt-2 font-display text-[1.45rem] font-semibold tracking-[-0.02em] text-ink-primary">{t("deadlines.heading")}</h2></div><ol className="grid flex-1 grid-cols-2 gap-px bg-border-medium lg:ml-12 lg:max-w-[760px] lg:grid-cols-4">{(["absence", "committee", "grades", "request"] as const).map((key) => <li key={key} className="bg-bg-surface px-4 py-3"><span className="block font-display text-[1.65rem] font-semibold leading-none text-ink-primary">{t(`deadlines.${key}.number`)}</span><span className="mt-2 block text-[0.75rem] leading-[1.4] text-ink-secondary">{t(`deadlines.${key}.label`)}</span></li>)}</ol></div>
        </div>
      </section>

      <section id="decision" className="section-padding scroll-mt-20" aria-labelledby="decision-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.48fr)] lg:items-end lg:gap-20"><div><h2 id="decision-heading" className="max-w-[17ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("decision.heading")}</h2><p className="mt-5 max-w-[67ch] text-pretty text-[1rem] leading-[1.75] text-ink-secondary">{t("decision.lead")}</p></div><p className="flex items-start gap-3 border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary"><Info size={19} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t("decision.disclaimer")}</p></div>

          <SemestrDecyzja />
        </div>
      </section>

      <section className="section-padding border-y border-border-medium bg-bg-elevated" aria-labelledby="calculator-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-12 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-20">
            <div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("calculator.label")}</p><h2 id="calculator-heading" className="mt-4 max-w-[13ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("calculator.heading")}</h2><p className="mt-5 max-w-[55ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t("calculator.lead")}</p><p className="mt-6 flex gap-3 border-t border-border-medium pt-4 text-[0.75rem] leading-[1.6] text-ink-tertiary"><Info size={18} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />{t("calculator.note")}</p></div>

            <SemestrKalkulator />
          </div>
        </div>
      </section>

      <section className="section-padding" aria-labelledby="semester-sources-heading">
        <div className="mx-auto max-w-[1200px]"><div className="flex flex-col gap-5 border-b border-border-medium pb-7 sm:flex-row sm:items-end sm:justify-between"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("sources.label")}</p><h2 id="semester-sources-heading" className="mt-3 font-display text-[clamp(1.8rem,3vw,2.75rem)] font-semibold tracking-[-0.03em] text-ink-primary">{t("sources.heading")}</h2></div><p className="max-w-[52ch] text-[0.8125rem] leading-[1.65] text-ink-secondary">{t("sources.lead")}</p></div><div className="grid border-b border-border-medium md:grid-cols-3">{[{ href: studyRegulationPage(20), icon: SealCheck, key: "regulation" }, { href: semesterInfopack, icon: Exam, key: "infopack" }, { href: semesterSources.fees, icon: CalendarDots, key: "fees" }].map(({ href, icon: Icon, key }) => <a key={key} href={href} target="_blank" rel="noopener noreferrer" className="semester-motion group flex min-h-[150px] items-start gap-4 border-t border-border-medium p-5 hover:bg-bg-elevated md:border-r md:first:border-l"><Icon size={24} weight="duotone" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><span className="flex min-h-full flex-1 flex-col"><span className="text-[0.875rem] font-semibold text-ink-primary">{t(`sources.${key}.title`)}</span><span className="mt-2 text-[0.75rem] leading-[1.55] text-ink-tertiary">{t(`sources.${key}.desc`)}</span><span className="mt-auto flex items-center gap-2 pt-4 text-[0.75rem] font-semibold text-accent">{t("sources.open")}<ArrowSquareOut size={15} weight="bold" className="transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" /></span></span></a>)}</div></div>
      </section>
    </>
  );
}
