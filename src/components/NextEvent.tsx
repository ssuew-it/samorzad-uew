"use client";

import { fetchEvents } from "@/lib/events-client";
import { useEffect, useState } from "react";
import { useTranslations, useLocale } from "next-intl";
import { ArrowUpRight } from "@phosphor-icons/react";
import { ScrollReveal } from "./ScrollReveal";
import { SplitFlap } from "./SplitFlap";
import { naGlowna, nazwaWydarzenia, tagWydarzenia, zakresDat, type Wydarzenie } from "@/lib/wydarzenia";

export function NextEvent() {
  const [next, setNext] = useState<{ event: Wydarzenie; days: number } | null>(null);
  const t = useTranslations("events");
  const locale = useLocale();

  useEffect(() => {
    let alive = true;
    fetchEvents<{ events?: Wydarzenie[] }>()
      .then((data) => alive && setNext(naGlowna(data.events ?? [])))
      // Bez prawdziwego źródła sekcja znika. Lepszy brak wydarzenia niż
      // efektowny licznik z wymyśloną datą.
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  if (!next) return null;
  const { event: ev, days } = next;

  const dateLabel = zakresDat(ev, locale);

  return (
    <section className="section-padding" aria-labelledby="event-heading">
      <div className="mx-auto max-w-[1200px]">
        <ScrollReveal>
          <p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-accent">
            {t("label")}
          </p>
          <h2
            id="event-heading"
            className="mt-3 font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary"
          >
            {t("heading")}
          </h2>
        </ScrollReveal>

        <ScrollReveal delay={0.1}>
          <div className="mt-8 overflow-hidden rounded-2xl border border-border-subtle bg-bg-surface">
            <div className="flex items-center justify-between gap-3 bg-[#0B1322] px-5 py-2.5 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-white/70">
              <span>{t("nearest")}</span>
              <span>{tagWydarzenia(ev.tag, locale)}</span>
            </div>
            <div className="flex flex-col gap-5 p-6 sm:flex-row sm:items-center sm:justify-between">
              <SplitFlap text={nazwaWydarzenia(ev, locale).toUpperCase()} size="lg" />
              <div className="shrink-0 sm:text-right">
                <p className="font-mono text-[0.8125rem] text-ink-secondary">{dateLabel}</p>
                <p className="mt-1 font-display text-[1.5rem] font-extrabold tracking-[-0.02em] text-accent">
                  {t("countdown", { days })}
                </p>
              </div>
            </div>
          </div>
        </ScrollReveal>

        <ScrollReveal>
          <a
            href="https://www.facebook.com/samorzad.ue/events"
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center gap-1.5 font-medium text-accent transition-colors hover:text-accent-dim"
          >
            {t("all")}
            <ArrowUpRight size={18} weight="regular" aria-hidden="true" />
          </a>
        </ScrollReveal>
      </div>
    </section>
  );
}
