"use client";

import { useState } from "react";
import { Zmiana } from "../Zmiana";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  ArrowSquareOut,
  Check,
  CheckCircle,
  ClipboardText,
  ClockCountdown,
  Copy,
  FileText,
  SealWarning,
} from "@phosphor-icons/react";
import { applicationsInfopack, studyRegulationPage } from "@/lib/living-documents";

/**
 * Interaktywny kawałek strony „Podania”.
 * Reszta strony renderuje się na serwerze (PodaniaContent.tsx).
 */

type ApplicationKey =
  | "where"
  | "template"
  | "conditional"
  | "repeat"
  | "ios"
  | "ips"
  | "transfer"
  | "extension"
  | "recognition"
  | "committee"
  | "lateRegistration"
  | "resumption"
  | "leave"
  | "promoter"
  | "appeal"
  | "studentId";

type GroupKey = "start" | "study" | "results" | "return" | "formal";

type Confidence = "regulation" | "mixed" | "infopack";

interface ApplicationType {
  key: ApplicationKey;
  group: GroupKey;
  infopackPage: number;
  section?: string;
  sourcePage?: number;
  confidence: Confidence;
  urgent?: boolean;
}

const applicationTypes: ApplicationType[] = [
  { key: "where", group: "start", infopackPage: 3, section: "§ 14", sourcePage: 13, confidence: "regulation" },
  { key: "template", group: "start", infopackPage: 4, section: "§ 12", sourcePage: 12, confidence: "regulation" },
  { key: "conditional", group: "results", infopackPage: 5, section: "§ 39-40", sourcePage: 28, confidence: "regulation" },
  { key: "repeat", group: "results", infopackPage: 6, section: "§ 39-40", sourcePage: 28, confidence: "regulation" },
  { key: "ios", group: "study", infopackPage: 7, section: "§ 15", sourcePage: 14, confidence: "mixed" },
  { key: "ips", group: "study", infopackPage: 8, section: "§ 16", sourcePage: 14, confidence: "mixed" },
  { key: "transfer", group: "study", infopackPage: 10, section: "§ 17", sourcePage: 15, confidence: "regulation" },
  { key: "extension", group: "results", infopackPage: 11, section: "§ 30 ust. 7", sourcePage: 24, confidence: "regulation", urgent: true },
  { key: "recognition", group: "study", infopackPage: 12, section: "§ 34-35", sourcePage: 26, confidence: "regulation" },
  { key: "committee", group: "results", infopackPage: 13, section: "§ 36-38", sourcePage: 26, confidence: "regulation", urgent: true },
  { key: "lateRegistration", group: "study", infopackPage: 14, section: "§ 24", sourcePage: 20, confidence: "mixed" },
  { key: "resumption", group: "return", infopackPage: 14, section: "§ 22", sourcePage: 18, confidence: "regulation" },
  { key: "leave", group: "study", infopackPage: 15, section: "§ 19-20", sourcePage: 16, confidence: "regulation" },
  { key: "promoter", group: "formal", infopackPage: 16, section: "§ 41 ust. 2", sourcePage: 29, confidence: "mixed" },
  { key: "appeal", group: "formal", infopackPage: 17, section: "§ 13-14", sourcePage: 13, confidence: "regulation", urgent: true },
  { key: "studentId", group: "formal", infopackPage: 18, confidence: "infopack" },
];

const groups: GroupKey[] = ["start", "study", "results", "return", "formal"];

/** Wybór rodzaju podania: lista, kroki i wzór do skopiowania. */
export function PodaniaKompas() {
  const t = useTranslations("applicationsLive");
  const [activeGroup, setActiveGroup] = useState<GroupKey>("results");
  const [activeKey, setActiveKey] = useState<ApplicationKey>("committee");
  const [copied, setCopied] = useState(false);

  const filtered = applicationTypes.filter((item) => item.group === activeGroup);
  const active = applicationTypes.find((item) => item.key === activeKey) ?? applicationTypes[0];
  const checklist = t.raw(`cases.${active.key}.checklist`) as string[];
  const steps = t.raw(`cases.${active.key}.steps`) as string[];

  function selectGroup(group: GroupKey) {
    setActiveGroup(group);
    setActiveKey(applicationTypes.find((item) => item.group === group)?.key ?? "where");
    setCopied(false);
  }

  async function copyTemplate() {
    await navigator.clipboard.writeText(t(`cases.${active.key}.template`));
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2200);
  }

  const confidenceLabel = t(`confidence.${active.confidence}`);

  return (
    <>
      <div className="mt-10 flex gap-2 overflow-x-auto border-y border-border-medium py-3" role="tablist" aria-label={t("groups.ariaLabel")}>
        {groups.map((group) => (
          <button
            key={group}
            type="button"
            role="tab"
            aria-selected={activeGroup === group}
            onClick={() => selectGroup(group)}
            className={`applications-motion min-h-11 shrink-0 rounded-full px-4 text-[0.8125rem] font-semibold transition-colors ${activeGroup === group ? "bg-[#153f70] text-white" : "bg-bg-elevated text-ink-secondary hover:text-ink-primary"}`}
          >
            {t(`groups.${group}`)}
          </button>
        ))}
      </div>
      <div className="mt-8 grid min-w-0 grid-cols-[minmax(0,1fr)] gap-8 lg:grid-cols-[minmax(280px,0.68fr)_minmax(0,1.32fr)] lg:gap-12">
        <div className="min-w-0 border-y border-border-medium" role="tabpanel">
          {filtered.map((item) => {
            const index = applicationTypes.findIndex((candidate) => candidate.key === item.key);
            const isActive = active.key === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={isActive}
                onClick={() => { setActiveKey(item.key); setCopied(false); }}
                className="application-case-button applications-motion group grid min-h-[76px] w-full grid-cols-[42px_minmax(0,1fr)_22px] items-center gap-3 border-b border-border-subtle px-2 py-3 text-left last:border-b-0 sm:px-4"
              >
                <span className={`font-display text-[1rem] font-semibold tabular-nums ${isActive ? "text-[#774900] dark:text-[#ffd46c]" : "text-ink-tertiary"}`} aria-hidden="true">
                  {String(index + 1).padStart(2, "0")}
                </span>
                <span className="min-w-0">
                  <span className="block text-[0.875rem] font-semibold leading-[1.4] text-ink-primary">{t(`cases.${item.key}.label`)}</span>
                  <span className={`mt-1 flex flex-wrap gap-x-2 text-[0.75rem] ${isActive ? "text-ink-secondary" : "text-ink-tertiary"}`}>
                    <span>{t("compass.infopackPage", { page: item.infopackPage })}</span>
                    {item.urgent ? <span className="font-semibold text-[#a64121] dark:text-[#ffad93]">{t("compass.urgent")}</span> : null}
                  </span>
                </span>
                <ArrowRight size={18} weight="bold" className={`transition-transform duration-200 ${isActive ? "translate-x-1 text-accent" : "text-ink-tertiary group-hover:translate-x-1"}`} aria-hidden="true" />
              </button>
            );
          })}
        </div>

        <div className="min-h-[690px] min-w-0" aria-live="polite">
          <Zmiana as="article" klucz={active.key} className="min-h-[690px] bg-bg-surface">
              <header className="border-b border-border-medium bg-bg-elevated px-5 py-4 sm:px-7">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="font-mono text-[0.75rem] font-medium text-ink-secondary">
                    {active.section ?? t("compass.infopackOnly")} · {t("compass.infopackPage", { page: active.infopackPage })}
                  </p>
                  <span className={`inline-flex items-center gap-2 text-[0.75rem] font-semibold ${active.confidence === "regulation" ? "text-[#17643b] dark:text-[#7ee2a8]" : "text-[#774900] dark:text-[#ffd46c]"}`}>
                    {active.confidence === "regulation" ? <CheckCircle size={15} weight="fill" /> : <SealWarning size={15} weight="fill" />}
                    {confidenceLabel}
                  </span>
                </div>
              </header>

              <div className="p-6 sm:p-9">
                <div className="flex flex-wrap items-start justify-between gap-5">
                  <div>
                    <p className="font-display text-[1rem] font-semibold text-[#774900] dark:text-[#ffd46c]">
                      {String(applicationTypes.findIndex((item) => item.key === active.key) + 1).padStart(2, "0")} / 16
                    </p>
                    <h3 className="mt-3 max-w-[19ch] text-balance font-display text-[clamp(1.9rem,3.4vw,3.2rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink-primary">
                      {t(`cases.${active.key}.title`)}
                    </h3>
                  </div>
                  {active.urgent ? (
                    <div className="flex max-w-[230px] items-start gap-3 rounded-lg bg-[#fff0e9] p-3 text-[#742b14] dark:bg-[#3c1d14] dark:text-[#ffc2ad]">
                      <ClockCountdown size={21} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />
                      <span className="text-[0.75rem] font-semibold leading-[1.5]">{t(`cases.${active.key}.deadline`)}</span>
                    </div>
                  ) : null}
                </div>

                <p className="mt-5 max-w-[68ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t(`cases.${active.key}.summary`)}</p>

                <div className="mt-8 grid gap-8 xl:grid-cols-2">
                  <section aria-labelledby={`checklist-${active.key}`}>
                    <h4 id={`checklist-${active.key}`} className="flex items-center gap-2 text-[0.8125rem] font-semibold text-ink-primary">
                      <ClipboardText size={19} weight="duotone" className="text-accent" aria-hidden="true" />
                      {t("compass.checklist")}
                    </h4>
                    <ul className="mt-3 border-y border-border-medium">
                      {checklist.map((item) => (
                        <li key={item} className="flex gap-3 border-b border-border-subtle py-3.5 last:border-b-0">
                          <Check size={17} weight="bold" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />
                          <span className="text-[0.8125rem] leading-[1.6] text-ink-secondary">{item}</span>
                        </li>
                      ))}
                    </ul>
                  </section>

                  <section aria-labelledby={`steps-${active.key}`}>
                    <h4 id={`steps-${active.key}`} className="flex items-center gap-2 text-[0.8125rem] font-semibold text-ink-primary">
                      <FileText size={19} weight="duotone" className="text-accent" aria-hidden="true" />
                      {t("compass.steps")}
                    </h4>
                    <ol className="mt-3 border-y border-border-medium">
                      {steps.map((step, index) => (
                        <li key={step} className="grid grid-cols-[26px_1fr] gap-3 border-b border-border-subtle py-3.5 last:border-b-0">
                          <span className="font-display text-[0.75rem] font-semibold text-[#774900] dark:text-[#ffd46c]" aria-hidden="true">{index + 1}</span>
                          <span className="text-[0.8125rem] leading-[1.6] text-ink-secondary">{step}</span>
                        </li>
                      ))}
                    </ol>
                  </section>
                </div>

                <div className="mt-8 bg-[#153f70] p-5 text-white sm:p-6">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <p className="text-[0.8125rem] font-semibold text-[#ffd46c]">{t("compass.template")}</p>
                    <button type="button" onClick={copyTemplate} className="applications-motion inline-flex min-h-10 items-center gap-2 rounded-lg bg-white px-4 py-2 text-[0.75rem] font-semibold text-[#173451] hover:bg-[#edf4ff]">
                      {copied ? <CheckCircle size={17} weight="fill" /> : <Copy size={17} weight="bold" />}
                      {copied ? t("compass.copied") : t("compass.copy")}
                    </button>
                  </div>
                  <p className="mt-4 whitespace-pre-line text-[0.8125rem] leading-[1.7] text-white/82">{t(`cases.${active.key}.template`)}</p>
                </div>

                <div className="mt-7 flex flex-wrap gap-3">
                  {active.sourcePage && active.section ? (
                    <a href={studyRegulationPage(active.sourcePage)} target="_blank" rel="noopener noreferrer" className="applications-motion group inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base hover:bg-accent-dim">
                      {t("compass.openSource", { section: active.section })}
                      <ArrowSquareOut size={18} weight="bold" className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" aria-hidden="true" />
                    </a>
                  ) : null}
                  <a href={applicationsInfopack} target="_blank" rel="noopener noreferrer" className="applications-motion inline-flex min-h-12 items-center gap-3 rounded-lg border border-border-medium px-5 py-3 text-[0.875rem] font-semibold text-ink-primary hover:bg-bg-elevated">
                    {t("compass.openInfopack", { page: active.infopackPage })}
                    <ArrowSquareOut size={18} weight="bold" aria-hidden="true" />
                  </a>
                </div>
              </div>
            </Zmiana>
        </div>
      </div>
    </>
  );
}
