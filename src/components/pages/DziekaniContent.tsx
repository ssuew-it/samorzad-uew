import { useTranslations } from "next-intl";
import { ArrowSquareOut } from "@phosphor-icons/react/ssr";
import { ScrollReveal } from "../ScrollReveal";
import { Duty } from "../people/OfficeHours";
import { EmailLink, Portrait } from "../people/OsobaUczelni";
import { dean } from "@/lib/people";
import { deanOfficeSources } from "@/lib/living-documents";
import type { Dyzur } from "@/lib/dyzury";
import { DziekaniWyszukiwarka } from "./DziekaniWyszukiwarka";

export function DziekaniContent({ dyzury }: { dyzury: Dyzur[] }) {
  const t = useTranslations("dziekani");
  const tc = useTranslations("common");

  return (
    <section className="section-padding" aria-labelledby="dziekani-heading">
      <div className="mx-auto max-w-[1200px]">
        <ScrollReveal>
          <h2
            id="dziekani-heading"
            className="max-w-[26ch] text-balance font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary"
          >
            {t("heading")}
          </h2>
          <p className="prose-constrained mt-4 text-pretty text-[1.0625rem] leading-[1.75] text-ink-secondary">{t("intro")}</p>
        </ScrollReveal>

        {/* Dziekan - bez kierunków; rozstrzyga sprawy z zamkniętej listy. */}
        <div className="reveal mt-12 grid gap-8 rounded-2xl border border-accent/40 bg-bg-surface p-6 sm:p-8 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:gap-12">
          <div className="flex flex-col items-start gap-6 sm:flex-row">
            <Portrait photo={dean.photo} name={dean.name} role={t("dziekanRole")} className="w-[132px] sm:w-[152px]" sizes="152px" />
            <div className="min-w-0">
              <h3 className="font-display text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary">
                {dean.name}
              </h3>
              <p className="mt-2 text-[0.9375rem] font-medium text-accent">{t("dziekanRole")}</p>
              {dean.email && <EmailLink email={dean.email} />}
              <Duty slots={dyzury.filter((d) => d.person === "dziekan")} />
            </div>
          </div>
          <div className="min-w-0">
            <h4 className="text-[1.0625rem] font-semibold text-ink-primary">{t("dean.scopeHeading")}</h4>
            <ul className="mt-3 grid gap-2">
              {(t.raw("dean.scope") as string[]).map((item) => (
                <li key={item} className="flex gap-3 text-[0.9375rem] leading-[1.55] text-ink-secondary">
                  <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  {item}
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/* Prodziekani - wspólny zakres spraw, potem wyszukiwarka i karty. */}
        <div className="mt-16 grid gap-8 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)] lg:gap-12">
          <div>
            <h3 className="font-display text-[clamp(1.375rem,2.2vw,1.75rem)] font-semibold tracking-[-0.02em] text-ink-primary">
              {t("viceHeading")}
            </h3>
            <p className="mt-3 text-pretty text-[0.9375rem] leading-[1.65] text-ink-secondary">{t("viceLead")}</p>
          </div>
          <ul className="grid gap-2">
            {(t.raw("viceScope") as string[]).map((item) => (
              <li key={item} className="flex gap-3 text-[0.9375rem] leading-[1.55] text-ink-secondary">
                <span aria-hidden="true" className="mt-[0.6em] h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                {item}
              </li>
            ))}
          </ul>
        </div>

        <DziekaniWyszukiwarka dyzury={dyzury} />

        <p className="mt-10 text-pretty text-[0.8125rem] leading-[1.6] text-ink-tertiary">
          {t("source")}{" "}
          <a
            href={deanOfficeSources.current}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-6 items-center gap-1 font-medium text-accent underline underline-offset-4 hover:text-accent-dim"
          >
            {t("sourceLink")}
            <ArrowSquareOut size={13} aria-hidden="true" />
            <span className="sr-only">({tc("newTab")})</span>
          </a>
        </p>
      </div>
    </section>
  );
}
