"use client";

import { useState } from "react";
import { Zmiana } from "../Zmiana";
import { useTranslations } from "next-intl";
import { ArrowRight, ArrowSquareOut, WarningCircle } from "@phosphor-icons/react";
import { studyRegulationPage } from "@/lib/living-documents";

/**
 * Interaktywny kawałek strony „Regulamin studiów”.
 * Reszta strony renderuje się na serwerze (RegulaminStudiowContent.tsx).
 */

type TopicKey =
  | "absence"
  | "grades"
  | "exams"
  | "conditional"
  | "registration"
  | "leave"
  | "applications";

interface Topic {
  key: TopicKey;
  section: string;
  page: number;
  correction?: boolean;
}

interface GradeScaleRow {
  name: string;
  grade: string;
  threshold: string;
}

const topics: Topic[] = [
  { key: "absence", section: "§ 18", page: 16 },
  { key: "grades", section: "§ 26-27", page: 21 },
  { key: "exams", section: "§ 28-31", page: 24 },
  { key: "conditional", section: "§ 39-40", page: 28, correction: true },
  { key: "registration", section: "§ 23-24", page: 19 },
  { key: "leave", section: "§ 19-20", page: 16 },
  { key: "applications", section: "§ 11-14", page: 11 },
];

/** Wybór tematu z Regulaminu Studiów. */
export function RegulaminTematy() {
  const t = useTranslations("studyRegLive");
  const [activeKey, setActiveKey] = useState<TopicKey>("absence");
  const activeTopic = topics.find((topic) => topic.key === activeKey) ?? topics[0];
  const activeIndex = topics.findIndex((topic) => topic.key === activeTopic.key);
  const facts = t.raw(`topics.${activeTopic.key}.facts`) as string[];
  const gradeScale = activeTopic.key === "grades"
    ? t.raw("topics.grades.scale") as GradeScaleRow[]
    : [];

  return (
    <div className="mt-12 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(280px,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
      <div role="group" aria-label={t("navigator.ariaLabel")} className="min-w-0 border-y border-border-medium">
        {topics.map((topic, index) => {
          const isActive = topic.key === activeKey;

          return (
            <button
              key={topic.key}
              type="button"
              aria-pressed={isActive}
              onClick={() => setActiveKey(topic.key)}
              className="living-topic-button living-regulation-motion group grid min-h-[76px] w-full grid-cols-[44px_minmax(0,1fr)_22px] items-center gap-4 border-b border-border-subtle px-2 py-3 text-left last:border-b-0 sm:px-4"
            >
              <span
                className={`font-display text-[1.25rem] font-semibold tabular-nums transition-colors duration-200 ${
                  isActive ? "text-[#754300] dark:text-[#ffbd3e]" : "text-ink-tertiary group-hover:text-accent"
                }`}
                aria-hidden="true"
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span>
                <span className="block text-[0.875rem] font-semibold leading-[1.4] text-ink-primary">
                  {t(`topics.${topic.key}.label`)}
                </span>
                <span
                  className={`mt-1 block font-mono text-[0.75rem] ${
                    isActive ? "text-ink-secondary" : "text-ink-tertiary"
                  }`}
                >
                  {topic.section}
                </span>
              </span>
              <ArrowRight
                size={18}
                weight="bold"
                className={`transition-transform duration-200 ${isActive ? "translate-x-1 text-accent" : "text-ink-tertiary group-hover:translate-x-1 group-hover:text-accent"}`}
                aria-hidden="true"
              />
            </button>
          );
        })}
      </div>

      <div className="min-h-[560px] min-w-0" aria-live="polite">
        <Zmiana as="article" klucz={activeTopic.key} className="min-h-[560px] bg-bg-surface">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-medium bg-bg-elevated px-5 py-4 sm:px-7">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="font-display text-[0.9375rem] font-semibold text-[#754300] dark:text-[#ffbd3e]">
                  {String(activeIndex + 1).padStart(2, "0")} / {String(topics.length).padStart(2, "0")}
                </p>
                <p className="font-mono text-[0.75rem] font-medium text-ink-secondary">
                  {activeTopic.section} · {t("navigator.sourcePage", { page: activeTopic.page })}
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-9">
              <h3 className="max-w-[18ch] text-balance font-display text-[clamp(1.9rem,3.5vw,3.25rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink-primary">
                {t(`topics.${activeTopic.key}.title`)}
              </h3>
              <p className="mt-5 max-w-[65ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">
                {t(`topics.${activeTopic.key}.summary`)}
              </p>

              {activeTopic.correction ? (
                <div className="mt-7 flex gap-3 rounded-lg border border-[#d6a400]/35 bg-[#fff8db] p-4 text-[#514000] dark:border-[#e6bd32]/30 dark:bg-[#3a310e] dark:text-[#fff0ae]">
                  <WarningCircle size={21} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
                  <div>
                    <p className="text-[0.8125rem] font-semibold">{t("correction.title")}</p>
                    <p className="mt-1 text-[0.8125rem] leading-[1.6]">{t("correction.body")}</p>
                  </div>
                </div>
              ) : null}

              {activeTopic.key === "grades" ? (
                <div className="mt-8 overflow-x-auto bg-[#214f83] px-5 py-6 text-white sm:px-7">
                  <table className="w-full min-w-[520px] border-collapse text-left">
                    <caption className="mb-5 text-left text-[0.8125rem] font-semibold text-white">
                      {t("navigator.gradeScale")}
                    </caption>
                    <thead>
                      <tr className="border-y border-white/70 text-[0.75rem] font-semibold text-[#ffbd3e]">
                        <th scope="col" className="px-2 py-3">{t("navigator.gradeName")}</th>
                        <th scope="col" className="px-2 py-3 text-center">{t("navigator.gradeValue")}</th>
                        <th scope="col" className="px-2 py-3 text-right">{t("navigator.gradeThreshold")}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {gradeScale.map((row) => (
                        <tr key={row.grade} className="border-b border-white/35 text-[0.8125rem]">
                          <td className="px-2 py-3.5">{row.name}</td>
                          <td className="px-2 py-3.5 text-center font-semibold tabular-nums">{row.grade}</td>
                          <td className="px-2 py-3.5 text-right tabular-nums">{row.threshold}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <p className="mt-5 text-[0.75rem] leading-[1.6] text-white/75">{facts[3]}</p>
                </div>
              ) : (
                <>
                  <h4 className="mt-8 text-[0.8125rem] font-semibold text-ink-primary">
                    {t("navigator.keyFacts")}
                  </h4>
                  <ul className="mt-3 border-y border-border-medium">
                    {facts.map((fact, index) => (
                      <li key={fact} className="grid grid-cols-[28px_1fr] gap-4 border-b border-border-subtle py-4 last:border-b-0">
                        <span className="font-display text-[0.75rem] font-semibold text-[#754300] dark:text-[#ffbd3e]" aria-hidden="true">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="text-[0.875rem] leading-[1.65] text-ink-secondary">{fact}</span>
                      </li>
                    ))}
                  </ul>
                </>
              )}

              <a
                href={studyRegulationPage(activeTopic.page)}
                target="_blank"
                rel="noopener noreferrer"
                className="living-regulation-motion group mt-7 inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base transition-[background-color,transform] duration-150 hover:bg-accent-dim active:scale-[0.98]"
              >
                {t("navigator.openSource", { section: activeTopic.section, page: activeTopic.page })}
                <ArrowSquareOut
                  size={18}
                  weight="bold"
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5"
                  aria-hidden="true"
                />
              </a>
            </div>
          </Zmiana>
      </div>
    </div>
  );
}
