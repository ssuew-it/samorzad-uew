"use client";

import { useMemo, useState } from "react";
import { Zmiana } from "../Zmiana";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  ArrowSquareOut,
  CheckCircle,
  ClockCountdown,
  Path,
  Plus,
  Scales,
  SealCheck,
  Trash,
  Warning,
} from "@phosphor-icons/react";
import { Link } from "@/i18n/navigation";
import { studyRegulationPage } from "@/lib/living-documents";

/**
 * Interaktywne kawałki strony „Zaliczenie semestru”.
 * Reszta strony renderuje się na serwerze (ZaliczenieSemestruContent.tsx).
 */

type SituationKey = "prepare" | "absence" | "missing" | "dispute" | "failed";

interface Situation {
  key: SituationKey;
  section: string;
  page: number;
  infopackPages: string;
  tone: "calm" | "urgent";
  href?: string;
}

const situations: Situation[] = [
  { key: "prepare", section: "§§ 25-31", page: 20, infopackPages: "3-7, 9-10", tone: "calm" },
  { key: "absence", section: "§§ 18, 30", page: 16, infopackPages: "5", tone: "urgent", href: "/infopacki/podania" },
  { key: "missing", section: "§ 31", page: 24, infopackPages: "8", tone: "urgent", href: "/infopacki/usos" },
  { key: "dispute", section: "§§ 36-38", page: 26, infopackPages: "11", tone: "urgent", href: "/infopacki/podania" },
  { key: "failed", section: "§§ 39-40", page: 28, infopackPages: "12-13", tone: "urgent", href: "/infopacki/podania" },
];

const gradeOptions = [2, 3, 3.5, 4, 4.5, 5];

function mappedGrade(average: number, hasNegative: boolean) {
  if (hasNegative) return 2;
  if (average >= 4.75) return 5;
  if (average >= 4.25) return 4.5;
  if (average >= 3.75) return 4;
  if (average >= 3.25) return 3.5;
  return 3;
}

/** Wybór sytuacji i dalsze kroki. */
export function SemestrDecyzja() {
  const t = useTranslations("semesterLive");
  const [activeKey, setActiveKey] = useState<SituationKey>("missing");
  const active = situations.find((item) => item.key === activeKey) ?? situations[0];
  const actions = t.raw(`situations.${active.key}.actions`) as string[];
  const checks = t.raw(`situations.${active.key}.checks`) as string[];

  return (
    <div className="mt-10 grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-[minmax(285px,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
      <div className="border-y border-border-medium" role="group" aria-label={t("decision.ariaLabel")}>
        {situations.map((situation, index) => {
          const isActive = active.key === situation.key;
          return <button key={situation.key} type="button" aria-pressed={isActive} onClick={() => setActiveKey(situation.key)} className="semester-situation-button semester-motion group grid min-h-[82px] w-full grid-cols-[32px_minmax(0,1fr)_22px] items-center gap-3 border-b border-border-subtle px-2 py-3 text-left last:border-b-0 sm:px-4"><span className={`font-mono text-[0.75rem] ${isActive ? "text-accent" : "text-ink-tertiary"}`}>{String(index + 1).padStart(2, "0")}</span><span><span className="block text-[0.875rem] font-semibold leading-[1.4] text-ink-primary">{t(`situations.${situation.key}.label`)}</span><span className={`mt-1 block text-[0.75rem] ${isActive ? "text-ink-secondary" : "text-ink-tertiary"}`}>{t(`situations.${situation.key}.moment`)}</span></span><ArrowRight size={18} weight="bold" className={`transition-transform ${isActive ? "translate-x-1 text-accent" : "text-ink-tertiary group-hover:translate-x-1"}`} aria-hidden="true" /></button>;
        })}
      </div>

      <div className="min-h-[650px] min-w-0" aria-live="polite">
        <Zmiana as="article" klucz={active.key} className="min-h-[650px] bg-bg-surface">
            <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-medium bg-bg-elevated px-5 py-4 sm:px-7"><p className="font-mono text-[0.75rem] font-medium text-ink-secondary">{active.section} · {t("decision.infopackPages", { pages: active.infopackPages })}</p><span className={`inline-flex items-center gap-2 text-[0.75rem] font-semibold ${active.tone === "urgent" ? "text-[#9a411f] dark:text-[#ffb294]" : "text-[#0f654d] dark:text-[#7fe1ba]"}`}>{active.tone === "urgent" ? <ClockCountdown size={16} weight="fill" aria-hidden="true" /> : <SealCheck size={16} weight="fill" aria-hidden="true" />}{t(`situations.${active.key}.badge`)}</span></header>
            <div className="p-6 sm:p-9">
              <h3 className="max-w-[20ch] text-balance font-display text-[clamp(1.9rem,3.4vw,3.2rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink-primary">{t(`situations.${active.key}.title`)}</h3>
              <p className="mt-5 max-w-[68ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t(`situations.${active.key}.summary`)}</p>
              <div className={`mt-6 flex gap-3 rounded-lg p-4 ${active.tone === "urgent" ? "bg-[#fff0e9] text-[#742b14] dark:bg-[#3c1d14] dark:text-[#ffc2ad]" : "bg-[#e9f6f0] text-[#165743] dark:bg-[#12352b] dark:text-[#8ee0c0]"}`}>{active.tone === "urgent" ? <Warning size={21} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" /> : <CheckCircle size={21} weight="fill" className="mt-0.5 shrink-0" aria-hidden="true" />}<p className="text-[0.8125rem] font-semibold leading-[1.55]">{t(`situations.${active.key}.signal`)}</p></div>

              <h4 className="mt-8 flex items-center gap-2 text-[0.8125rem] font-semibold text-ink-primary"><Path size={19} weight="duotone" className="text-accent" aria-hidden="true" />{t("decision.next")}</h4>
              <ol className="mt-4 grid gap-px bg-border-medium sm:grid-cols-3">{actions.map((action, index) => <li key={action} className="bg-bg-surface p-4"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-[0.75rem] font-bold text-bg-base">{index + 1}</span><p className="mt-4 text-[0.8125rem] font-medium leading-[1.55] text-ink-primary">{action}</p></li>)}</ol>

              <h4 className="mt-8 text-[0.8125rem] font-semibold text-ink-primary">{t("decision.check")}</h4>
              <ul className="mt-3 border-y border-border-medium">{checks.map((check) => <li key={check} className="flex gap-3 border-b border-border-subtle py-3.5 last:border-b-0"><CheckCircle size={17} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><span className="text-[0.8125rem] leading-[1.6] text-ink-secondary">{check}</span></li>)}</ul>

              <div className="mt-7 flex flex-wrap gap-3">{active.href ? <Link href={active.href} className="semester-motion inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base hover:bg-accent-dim">{t(`situations.${active.key}.cta`)}<ArrowRight size={18} weight="bold" aria-hidden="true" /></Link> : null}<a href={studyRegulationPage(active.page)} target="_blank" rel="noopener noreferrer" className="semester-motion inline-flex min-h-12 items-center gap-3 rounded-lg border border-border-medium px-5 py-3 text-[0.875rem] font-semibold text-ink-primary hover:bg-bg-elevated">{t("decision.source", { section: active.section })}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" /></a></div>
            </div>
          </Zmiana>
      </div>
    </div>
  );
}

/** Kalkulator oceny z przedmiotu. */
export function SemestrKalkulator() {
  const t = useTranslations("semesterLive");
  const [hasLecture, setHasLecture] = useState(true);
  const [lectureGrade, setLectureGrade] = useState(5);
  const [otherGrades, setOtherGrades] = useState([5, 3]);
  const calculation = useMemo(() => {
    const otherAverage = otherGrades.reduce((sum, grade) => sum + grade, 0) / otherGrades.length;
    const raw = hasLecture ? lectureGrade * 0.5 + otherAverage * 0.5 : otherAverage;
    const hasNegative = (hasLecture && lectureGrade === 2) || otherGrades.some((grade) => grade === 2);
    return { raw, final: mappedGrade(raw, hasNegative), hasNegative };
  }, [hasLecture, lectureGrade, otherGrades]);

  function changeOtherGrade(index: number, grade: number) {
    setOtherGrades((current) => current.map((item, itemIndex) => itemIndex === index ? grade : item));
  }

  return (
    <div className="bg-bg-surface p-5 sm:p-8">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-border-medium pb-5"><div className="flex items-center gap-3"><Scales size={24} weight="duotone" className="text-accent" aria-hidden="true" /><p className="text-[0.875rem] font-semibold text-ink-primary">{t("calculator.hasLecture")}</p></div><div className="flex rounded-lg bg-bg-elevated p-1" role="group" aria-label={t("calculator.hasLecture")}><button type="button" aria-pressed={hasLecture} onClick={() => setHasLecture(true)} className={`semester-motion min-h-10 rounded-md px-4 text-[0.8125rem] font-semibold ${hasLecture ? "bg-[#174b82] text-white" : "text-ink-secondary"}`}>{t("calculator.yes")}</button><button type="button" aria-pressed={!hasLecture} onClick={() => setHasLecture(false)} className={`semester-motion min-h-10 rounded-md px-4 text-[0.8125rem] font-semibold ${!hasLecture ? "bg-[#174b82] text-white" : "text-ink-secondary"}`}>{t("calculator.no")}</button></div></div>

      <div className="mt-6 space-y-4">
        {hasLecture ? <label className="grid items-center gap-3 sm:grid-cols-[minmax(0,1fr)_120px]"><span><span className="block text-[0.8125rem] font-semibold text-ink-primary">{t("calculator.lecture")}</span><span className="mt-1 block text-[0.75rem] text-ink-tertiary">{t("calculator.weightHalf")}</span></span><select value={lectureGrade} onChange={(event) => setLectureGrade(Number(event.target.value))} className="min-h-11 rounded-lg border border-border-medium bg-bg-surface px-3 text-[0.875rem] font-semibold text-ink-primary">{gradeOptions.map((grade) => <option key={grade} value={grade}>{grade.toFixed(1)}</option>)}</select></label> : null}
        {otherGrades.map((grade, index) => <div key={index} className="grid items-center gap-3 border-t border-border-subtle pt-4 sm:grid-cols-[minmax(0,1fr)_120px_44px]"><label htmlFor={`semester-grade-${index}`}><span className="block text-[0.8125rem] font-semibold text-ink-primary">{t("calculator.other", { number: index + 1 })}</span><span className="mt-1 block text-[0.75rem] text-ink-tertiary">{hasLecture ? t("calculator.sharedHalf", { count: otherGrades.length }) : t("calculator.equalWeight", { count: otherGrades.length })}</span></label><select id={`semester-grade-${index}`} value={grade} onChange={(event) => changeOtherGrade(index, Number(event.target.value))} className="min-h-11 rounded-lg border border-border-medium bg-bg-surface px-3 text-[0.875rem] font-semibold text-ink-primary">{gradeOptions.map((option) => <option key={option} value={option}>{option.toFixed(1)}</option>)}</select><button type="button" disabled={otherGrades.length === 1} onClick={() => setOtherGrades((current) => current.filter((_, itemIndex) => itemIndex !== index))} className="semester-motion flex h-11 w-11 items-center justify-center rounded-lg text-ink-tertiary hover:bg-bg-elevated hover:text-ink-primary disabled:opacity-30" aria-label={t("calculator.remove", { number: index + 1 })}><Trash size={18} aria-hidden="true" /></button></div>)}
      </div>

      <div className="mt-5 flex flex-wrap items-end justify-between gap-5 border-t border-border-medium pt-5"><button type="button" disabled={otherGrades.length >= 4} onClick={() => setOtherGrades((current) => [...current, 3])} className="semester-motion inline-flex min-h-11 items-center gap-2 rounded-lg border border-border-medium px-4 text-[0.8125rem] font-semibold text-ink-primary hover:bg-bg-elevated disabled:opacity-40"><Plus size={17} weight="bold" aria-hidden="true" />{t("calculator.add")}</button><div className="text-right"><p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-tertiary">{t("calculator.raw")}: {calculation.raw.toFixed(2)}</p><output aria-label={t("calculator.outputLabel")} className={`mt-1 block font-display text-[3.4rem] font-semibold leading-none ${calculation.hasNegative ? "text-[#ad3f22] dark:text-[#ff9d80]" : "text-accent"}`}>{calculation.final.toFixed(1)}</output><p className="mt-2 text-[0.75rem] font-semibold text-ink-secondary">{calculation.hasNegative ? t("calculator.negative") : t("calculator.final")}</p></div></div>
    </div>
  );
}
