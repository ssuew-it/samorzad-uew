import { useTranslations } from "next-intl";
import { ArrowDown, Info, PaperPlaneTilt } from "@phosphor-icons/react/ssr";
import { Breadcrumbs } from "../Breadcrumbs";
import { InfopackSourceVisual } from "../InfopackCover";
import { deanInfopack } from "@/lib/living-documents";
import { SprawyWybor, SprawyKierunek, SprawyWzor } from "./SprawyStudenckieWyspy";

export function SprawyStudenckieContent() {
  const t = useTranslations("studentMattersLive");
  const tc = useTranslations("common");

  const mailTemplate = t("message.template");

  return (
    <>
      <section className="matters-hero relative overflow-hidden border-b border-white/10 bg-[#10223f] text-white" aria-labelledby="matters-title">
        <div className="relative mx-auto max-w-[1200px] px-6 pb-16 pt-[128px] md:pb-20 md:pt-[140px]">
          <div className="matters-enter matters-enter-1 matters-breadcrumbs"><Breadcrumbs items={[{ label: tc("home"), href: "/" }, { label: t("breadcrumbs.infopacks"), href: "/infopacki" }, { label: t("heroTitle") }]} /></div>
          <div className="mt-10 grid items-end gap-12 lg:grid-cols-[minmax(0,1.05fr)_minmax(320px,0.58fr)] lg:gap-20">
            <div><p className="matters-enter matters-enter-2 inline-flex items-center gap-3 text-[0.8125rem] font-semibold text-[#a8d7ff]">{t("heroLabel")}</p><h1 id="matters-title" className="matters-enter matters-enter-3 mt-6 max-w-[12ch] text-balance font-display text-[clamp(2.8rem,6.2vw,5.8rem)] font-semibold leading-[0.94] tracking-[-0.04em]">{t("heroTitle")}</h1><p className="matters-enter matters-enter-4 mt-7 max-w-[62ch] text-pretty text-[1.0625rem] leading-[1.75] text-white/76 sm:text-[1.125rem]">{t("heroLead")}</p><a href="#router" className="matters-motion group mt-8 inline-flex min-h-12 items-center gap-3 rounded-lg bg-[#62c7ff] px-6 py-3 font-semibold text-[#08203d] hover:bg-[#a7e2ff]">{t("heroCta")}<ArrowDown size={19} weight="bold" className="transition-transform group-hover:translate-y-1" aria-hidden="true" /></a></div>
            <InfopackSourceVisual
              src="/photos/infopacki/sprawy-cover.jpg"
              href={deanInfopack}
              openLabel={t("source.title")}
              sourceLabel={t("source.label")}
              sourceTitle={t("source.title")}
              details={[
                { label: t("source.matters"), value: "6" },
                { label: t("source.doors"), value: "4" },
                { label: t("source.checked"), value: "13.08.2026" },
              ]}
              className="order-first [&>figcaption]:hidden lg:order-none lg:[&>figcaption]:block"
            />
          </div>
        </div>
      </section>

      <section id="router" className="section-padding scroll-mt-20" aria-labelledby="router-heading">
        <div className="mx-auto max-w-[1200px]">
          <div className="grid gap-7 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.48fr)] lg:items-end lg:gap-20"><div><h2 id="router-heading" className="max-w-[17ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("router.heading")}</h2><p className="mt-5 max-w-[67ch] text-pretty text-[1rem] leading-[1.75] text-ink-secondary">{t("router.lead")}</p></div><p className="flex items-start gap-3 border-t border-border-medium pt-4 text-[0.8125rem] leading-[1.6] text-ink-secondary"><Info size={19} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t("router.rule")}</p></div>
          <SprawyWybor />
        </div>
      </section>

      <section className="section-padding border-y border-border-medium bg-bg-elevated" aria-labelledby="programme-heading">
        <div className="mx-auto max-w-[1200px]"><div className="grid gap-12 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("programme.label")}</p><h2 id="programme-heading" className="mt-4 max-w-[14ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("programme.heading")}</h2><p className="mt-5 max-w-[55ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t("programme.lead")}</p></div><SprawyKierunek /></div></div>
      </section>

      <section className="section-padding" aria-labelledby="message-heading"><div className="mx-auto max-w-[1200px]"><div className="grid gap-12 lg:grid-cols-[minmax(0,0.7fr)_minmax(0,1.3fr)] lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("message.label")}</p><h2 id="message-heading" className="mt-4 max-w-[13ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("message.heading")}</h2><p className="mt-5 max-w-[55ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t("message.lead")}</p></div><div className="bg-[#102d53] p-5 text-white sm:p-8"><div className="flex items-center justify-between gap-4 border-b border-white/20 pb-5"><p className="flex items-center gap-3 text-[0.8125rem] font-semibold"><PaperPlaneTilt size={20} weight="duotone" className="text-[#62c7ff]" aria-hidden="true" />{t("message.subject")}</p><SprawyWzor mailTemplate={mailTemplate} /></div><pre className="mt-6 whitespace-pre-wrap font-sans text-[0.8125rem] leading-[1.75] text-white/82">{mailTemplate}</pre></div></div></div></section>
    </>
  );
}
