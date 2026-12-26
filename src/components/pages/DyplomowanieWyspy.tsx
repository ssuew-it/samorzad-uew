"use client";

import { type CSSProperties, useMemo, useState } from "react";
import { Zmiana } from "../Zmiana";
import { useLocale, useTranslations } from "next-intl";
import {
  Check,
  CheckCircle,
  Exam,
  FileText,
  Gauge,
  GraduationCap,
  ShieldCheck,
  UploadSimple,
  WarningDiamond,
} from "@phosphor-icons/react";
import { InfopackSourceVisual } from "../InfopackCover";
import { najblizszyWariant, WARIANTY_KEYS, type TerminyDyplomowania, type Wariant } from "@/lib/dyplomowanie-terminy";
import { formatActDate, formatActDateLong } from "@/lib/docMeta";
import { terminState, type Termin } from "@/lib/terminy";
import { useTerminFormat, useToday } from "../terminy-ui";
import { diplomaInfopack } from "@/lib/living-documents";

/**
 * Interaktywne kawałki strony „Dyplomowanie”.
 * Reszta strony renderuje się na serwerze (DyplomowanieContent.tsx).
 */

type GateKey = "grades" | "promoter" | "finance" | "apd" | "jsa" | "reviews";

type JsaKey = "green" | "orange" | "red";

type ExamKey = "chair" | "promoter" | "reviewer";

type GradeKey = "studies" | "promoter" | "reviewer" | "examOne" | "examTwo" | "examThree";

const gateKeys: GateKey[] = ["grades", "promoter", "finance", "apd", "jsa", "reviews"];

const jsaKeys: JsaKey[] = ["green", "orange", "red"];

const examKeys: ExamKey[] = ["chair", "promoter", "reviewer"];

const stageKeys = ["final", "metadata", "similarity", "decision", "reviews", "defence"] as const;

type StageKey = (typeof stageKeys)[number];

const stageIcons = [FileText, UploadSimple, ShieldCheck, CheckCircle, Exam, GraduationCap];

/** Okładka z najbliższym terminem - dzień bierzemy z przeglądarki. */
export function DyplomOkladka({ terminy }: { terminy: TerminyDyplomowania }) {
  const t = useTranslations("diplomaLive");
  const locale = useLocale();
  // Dzień bierzemy z przeglądarki (na serwerze null), bo strona bywa z cache.
  const today = useToday();
  const najblizszy = najblizszyWariant(terminy, today === null ? "" : new Date(today).toLocaleDateString("en-CA"));

  return (
    <InfopackSourceVisual
      src="/photos/infopacki/dyplomowanie-cover.jpg"
      href={diplomaInfopack}
      openLabel={t("sources.infopack")}
      sourceLabel={t(`deadlines.profiles.${najblizszy}.label`)}
      sourceTitle={t("status.title")}
      details={[
        { label: t("status.primary"), value: formatActDate(terminy.warianty[najblizszy].primary.start, locale) },
        { label: t("status.final"), value: formatActDate(terminy.warianty[najblizszy].final.start, locale) },
      ]}
      className="order-first [&>figcaption]:hidden lg:order-none lg:[&>figcaption]:block"
    />
  );
}

/** Lista kontrolna przed obroną. */
export function DyplomGotowosc() {
  const t = useTranslations("diplomaLive");
  const [gates, setGates] = useState<Record<GateKey, boolean>>({ grades: false, promoter: false, finance: false, apd: false, jsa: false, reviews: false });
  const completed = gateKeys.filter((key) => gates[key]).length;
  const progress = Math.round((completed / gateKeys.length) * 100);
  const nextGate = gateKeys.find((key) => !gates[key]);

  return (
    <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.06fr)_minmax(300px,0.54fr)] lg:gap-14">
      <div className="border-y border-border-medium" data-testid="diploma-gates">
        {gateKeys.map((key, index) => (
          <label key={key} className="diploma-gate group grid cursor-pointer grid-cols-[44px_minmax(0,1fr)] gap-4 border-b border-border-subtle px-1 py-5 last:border-b-0 sm:px-5">
            <input type="checkbox" checked={gates[key]} onChange={() => setGates((current) => ({ ...current, [key]: !current[key] }))} className="peer sr-only" />
            <span className="diploma-check flex h-11 w-11 items-center justify-center rounded-full border border-border-medium bg-bg-surface text-transparent peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-accent peer-checked:border-[#14795f] peer-checked:bg-[#14795f] peer-checked:text-white"><Check size={20} weight="bold" aria-hidden="true" /></span>
            <span><span className="flex items-start justify-between gap-4"><span className="text-[0.9375rem] font-semibold leading-[1.5] text-ink-primary">{t(`readiness.gates.${key}.title`)}</span><span className="font-mono text-[0.75rem] text-ink-tertiary">0{index + 1}</span></span><span className="mt-2 block max-w-[70ch] text-[0.75rem] leading-[1.6] text-ink-secondary">{t(`readiness.gates.${key}.body`)}</span></span>
          </label>
        ))}
      </div>

      <aside className="sticky top-24 self-start bg-[#0e332c] p-6 text-white sm:p-8" aria-live="polite">
        <div className="flex items-center justify-between gap-4"><p className="flex items-center gap-2 text-[0.8125rem] font-semibold text-[#8ff0d4]"><Gauge size={20} weight="duotone" aria-hidden="true" />{t("readiness.resultLabel")}</p><span className="font-display text-[2rem] font-semibold tabular-nums" data-testid="readiness-progress">{progress}%</span></div>
        <div className="mt-5 h-2 overflow-hidden rounded-full bg-white/15" aria-hidden="true"><span className="block h-full rounded-full bg-[#66e5c1] transition-[width] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none" style={{ width: `${progress}%` }} /></div>
        <p className="mt-3 font-mono text-[0.75rem] text-white/55">{t("readiness.count", { completed, total: gateKeys.length })}</p>
        <Zmiana klucz={nextGate ?? "complete"} z="translateY(10px)" do="translateY(-6px)" className="mt-8 border-t border-white/20 pt-6" data-testid="next-gate">
            <p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-white/50">{nextGate ? t("readiness.next") : t("readiness.completeLabel")}</p>
            <h3 className="mt-3 text-[1.05rem] font-semibold">{nextGate ? t(`readiness.gates.${nextGate}.title`) : t("readiness.completeTitle")}</h3>
            <p className="mt-3 text-[0.75rem] leading-[1.65] text-white/68">{nextGate ? t(`readiness.gates.${nextGate}.action`) : t("readiness.completeBody")}</p>
          </Zmiana>
        <button type="button" onClick={() => setGates({ grades: false, promoter: false, finance: false, apd: false, jsa: false, reviews: false })} className="diploma-motion mt-7 min-h-11 text-[0.75rem] font-semibold text-[#8ff0d4] hover:text-white">{t("readiness.reset")}</button>
      </aside>
    </div>
  );
}

/** Mapa etapów pracy w APD. */
export function DyplomMapa() {
  const t = useTranslations("diplomaLive");
  const [activeStage, setActiveStage] = useState<StageKey>("metadata");
  const activeStageIndex = stageKeys.indexOf(activeStage);
  const ActiveStageIcon = stageIcons[activeStageIndex];

  return (
    <div className="diploma-process-map mt-10 scroll-mt-24 overflow-hidden border border-[#285b4f] bg-[#0e332c] text-white" data-testid="diploma-process-map">
      <div className="grid lg:grid-cols-[minmax(250px,0.56fr)_minmax(0,1.44fr)]">
        <nav className="border-b border-white/15 bg-[#0a2924] lg:border-b-0 lg:border-r" aria-label={t("timeline.navigatorLabel")}>
          <div className="flex items-center justify-between border-b border-white/15 px-5 py-4">
            <p className="text-[0.75rem] font-semibold text-[#8ff0d4]">{t("timeline.label")}</p>
            <span className="font-mono text-[0.75rem] text-white/50">{activeStageIndex + 1}/{stageKeys.length}</span>
          </div>
          <ol className="diploma-stage-rail flex overflow-x-auto focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#8ff0d4] lg:grid lg:grid-cols-1 lg:overflow-visible" tabIndex={0} aria-label={t("timeline.navigatorLabel")}>
            {stageKeys.map((stage, index) => {
              const Icon = stageIcons[index];
              const isActive = stage === activeStage;
              const isPast = index < activeStageIndex;
              return (
                <li key={stage} className="min-w-[190px] flex-none border-r border-white/10 last:border-r-0 lg:min-w-0 lg:border-b lg:border-r-0 lg:last:border-b-0">
                  <button
                    type="button"
                    aria-current={isActive ? "step" : undefined}
                    onClick={() => setActiveStage(stage)}
                    className="diploma-stage-button grid min-h-[76px] w-full grid-cols-[34px_minmax(0,1fr)_24px] items-center gap-3 px-4 py-3 text-left"
                  >
                    <span className={`flex h-8 w-8 items-center justify-center rounded-full ${isActive ? "bg-[#66e5c1] text-[#09251f]" : isPast ? "bg-white/15 text-[#8ff0d4]" : "bg-white/7 text-white/55"}`}>
                      <Icon size={17} weight={isActive ? "fill" : "duotone"} aria-hidden="true" />
                    </span>
                    <span className={`text-[0.75rem] font-semibold leading-[1.4] ${isActive ? "text-white" : "text-white/68"}`}>{t(`timeline.stages.${stage}.title`)}</span>
                    <span className="font-mono text-[0.75rem] text-white/70">0{index + 1}</span>
                  </button>
                </li>
              );
            })}
          </ol>
        </nav>

        <div className="min-w-0 p-5 sm:p-8 lg:p-10">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/15 pb-4">
            <p className="font-mono text-[0.75rem] text-white/55">APD / {t("timeline.fileLabel")}</p>
            <span className="inline-flex items-center gap-2 text-[0.75rem] font-semibold text-[#8ff0d4]"><span className="h-2 w-2 rounded-full bg-[#66e5c1]" aria-hidden="true" />{t("timeline.statusLabel")}</span>
          </div>

          <Zmiana as="article" klucz={activeStage} className="grid gap-8 py-8 md:grid-cols-[minmax(190px,0.72fr)_minmax(0,1.28fr)] md:items-center md:gap-12" aria-live="polite" data-testid="diploma-stage-detail">
              <div className="diploma-file-sheet mx-auto flex aspect-[0.74] w-full max-w-[250px] flex-col bg-white p-6 text-[#0e332c] sm:p-7" aria-hidden="true">
                <div className="flex items-start justify-between gap-4">
                  <span className="font-display text-[1.45rem] font-semibold tracking-[-0.03em]">APD</span>
                  <span className="font-mono text-[0.75rem]">0{activeStageIndex + 1}</span>
                </div>
                <span className="mt-8 flex h-14 w-14 items-center justify-center rounded-full bg-[#dff7f0] text-[#14795f]"><ActiveStageIcon size={28} weight="duotone" /></span>
                <div className="mt-7 space-y-3">
                  <span className="block h-1.5 w-full bg-[#c8d9d4]" />
                  <span className="block h-1.5 w-[82%] bg-[#c8d9d4]" />
                  <span className="block h-1.5 w-[58%] bg-[#c8d9d4]" />
                </div>
                <span className="diploma-file-stamp mt-auto border-2 border-[#14795f] px-3 py-2 text-center text-[0.75rem] font-bold uppercase tracking-[0.08em] text-[#14795f]">{t(`timeline.stages.${activeStage}.stamp`)}</span>
              </div>

              <div>
                <p className="text-[0.75rem] font-semibold text-[#8ff0d4]">{t("timeline.ownerLabel")}: {t(`timeline.stages.${activeStage}.owner`)}</p>
                <h3 className="mt-4 max-w-[18ch] text-balance font-display text-[clamp(1.8rem,3.5vw,3.2rem)] font-semibold leading-[1.04] tracking-[-0.03em]">{t(`timeline.stages.${activeStage}.title`)}</h3>
                <p className="mt-5 max-w-[58ch] text-pretty text-[0.875rem] leading-[1.75] text-white/72">{t(`timeline.stages.${activeStage}.body`)}</p>
                <div className="mt-7 border-y border-white/15 py-5">
                  <p className="text-[0.75rem] font-semibold text-white/50">{t("timeline.proofLabel")}</p>
                  <p className="mt-2 text-[0.8125rem] font-semibold leading-[1.55] text-white/90">{t(`timeline.stages.${activeStage}.proof`)}</p>
                </div>
              </div>
            </Zmiana>

          <div className="h-1 overflow-hidden bg-white/10" aria-hidden="true">
            <span className="block h-full bg-[#66e5c1] transition-[width] duration-[400ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none" style={{ width: `${((activeStageIndex + 1) / stageKeys.length) * 100}%` }} />
          </div>
        </div>
      </div>
    </div>
  );
}

/** Terminy złożenia pracy zależnie od rodzaju studiów. */
export function DyplomTerminy({ terminy }: { terminy: TerminyDyplomowania }) {
  const t = useTranslations("diplomaLive");
  const locale = useLocale();
  // Dzień bierzemy z przeglądarki (na serwerze null), bo strona bywa z cache.
  const today = useToday();
  const { state } = useTerminFormat();
  const stan = (tm: Termin) => {
    if (today === null) return "\u00a0";
    const s = terminState(tm, today);
    return s === null ? t("deadlines.passed") : s.kind === "now" ? t("deadlines.today") : state(s);
  };
  const [wybrany, setWybrany] = useState<Wariant | null>(null);
  const najblizszy = najblizszyWariant(terminy, today === null ? "" : new Date(today).toLocaleDateString("en-CA"));
  const deadline = wybrany ?? najblizszy;
  const wariant = terminy.warianty[deadline];

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1.28fr)] lg:gap-20"><div><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("deadlines.label")}</p><h2 id="deadlines-heading" className="mt-4 max-w-[13ch] text-balance font-display text-[clamp(2.25rem,4.8vw,4.25rem)] font-semibold leading-[1.02] tracking-[-0.035em] text-ink-primary">{t("deadlines.heading")}</h2><p className="mt-5 text-[0.875rem] leading-[1.7] text-ink-secondary">{t("deadlines.lead")}</p><p className="mt-4 text-[0.75rem] leading-[1.6] text-ink-tertiary">{t("deadlines.source", { source: wariant.primary.source.label[locale === "en" ? "en" : "pl"] })}</p></div><div><fieldset><legend className="text-[0.8125rem] font-semibold text-ink-primary">{t("deadlines.legend")}</legend><div className="mt-4 flex flex-wrap gap-2">{WARIANTY_KEYS.map((key) => <button key={key} type="button" aria-pressed={deadline === key} onClick={() => setWybrany(key)} className="diploma-choice min-h-11 border border-border-medium bg-bg-surface px-4 py-2 text-left text-[0.75rem] font-semibold text-ink-secondary">{t(`deadlines.profiles.${key}.label`)}</button>)}</div></fieldset><div className="mt-6 grid gap-px bg-border-medium sm:grid-cols-2" aria-live="polite"><div className="bg-bg-surface p-6"><p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-tertiary">{t("deadlines.primary")}</p><p className="mt-3 font-display text-[2rem] font-semibold text-ink-primary tabular-nums" data-testid="primary-date"><time dateTime={wariant.primary.start}>{formatActDate(wariant.primary.start, locale)}</time></p><p className="mt-2 text-[0.75rem] text-[#9b4b19] dark:text-[#ffb787]">{stan(wariant.primary)}</p></div><div className="bg-[#0e332c] p-6 text-white"><p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-white/55">{t("deadlines.final")}</p><p className="mt-3 font-display text-[2rem] font-semibold tabular-nums"><time dateTime={wariant.final.start}>{formatActDate(wariant.final.start, locale)}</time></p><p className="mt-2 text-[0.75rem] text-[#8ff0d4]">{stan(wariant.final)}</p></div></div><p className="mt-5 flex gap-3 text-[0.75rem] leading-[1.6] text-ink-secondary"><WarningDiamond size={19} weight="duotone" className="mt-0.5 shrink-0 text-[#a4591d]" aria-hidden="true" />{t("deadlines.warning")}</p>
      <div className="mt-8 border-t border-border-medium pt-6" data-testid="no-exams"><h3 className="text-[1rem] font-semibold text-ink-primary">{t("deadlines.noExams.heading")}</h3><p className="mt-2 text-[0.8125rem] leading-[1.6] text-ink-secondary">{t("deadlines.noExams.lead")}</p><ul className="mt-4 divide-y divide-border-subtle text-[0.875rem] text-ink-primary">{terminy.bezObron.map((o) => <li key={o.id} className="py-2.5 tabular-nums">{t("deadlines.noExams.range", { from: formatActDateLong(o.start, locale), to: formatActDateLong(o.end ?? o.start, locale) })}</li>)}</ul></div>
    </div></div>
  );
}

/** Co znaczy wynik JSA. */
export function DyplomJsa() {
  const t = useTranslations("diplomaLive");
  const [jsa, setJsa] = useState<JsaKey>("green");

  return (
    <div><div className="grid grid-cols-3 gap-px bg-border-medium" role="group" aria-label={t("jsa.legend")}>{jsaKeys.map((key) => <button key={key} type="button" aria-pressed={jsa === key} onClick={() => setJsa(key)} className={`diploma-jsa diploma-jsa-${key} min-h-[78px] bg-bg-surface px-3 py-4 text-center`}><span className="block font-display text-[1.2rem] font-semibold text-ink-primary">{t(`jsa.states.${key}.range`)}</span><span className="mt-1 block text-[0.75rem] font-semibold text-ink-secondary">{t(`jsa.states.${key}.color`)}</span></button>)}</div><article key={jsa} className="wejscie mt-5 border border-[#5ea58f] bg-bg-elevated p-6" aria-live="polite" data-testid="jsa-result" style={{ "--z": "translateY(7px)", "--czas": "220ms" } as CSSProperties}><h3 className="text-[1rem] font-semibold text-ink-primary">{t(`jsa.states.${jsa}.title`)}</h3><p className="mt-3 text-[0.8125rem] leading-[1.65] text-ink-secondary">{t(`jsa.states.${jsa}.body`)}</p></article><p className="mt-5 text-[0.75rem] leading-[1.6] text-ink-tertiary">{t("jsa.rule")}</p></div>
  );
}

/** Trzy pytania na obronie. */
export function DyplomEgzamin() {
  const t = useTranslations("diplomaLive");
  const [exam, setExam] = useState<ExamKey>("chair");

  return (
    <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,0.78fr)_minmax(0,1.22fr)] lg:gap-14"><div className="border-y border-white/20">{examKeys.map((key, index) => <button key={key} type="button" aria-pressed={exam === key} onClick={() => setExam(key)} className="diploma-exam-button grid min-h-[88px] w-full grid-cols-[36px_minmax(0,1fr)] items-center gap-4 border-b border-white/15 px-2 text-left last:border-b-0"><span className="font-mono text-[0.75rem] text-[#9db8ff]">0{index + 1}</span><span><span className="block text-[0.875rem] font-semibold">{t(`exam.questions.${key}.source`)}</span><span className="mt-1 block text-[0.75rem] text-white/75">{t(`exam.questions.${key}.role`)}</span></span></button>)}</div><article key={exam} className="wejscie bg-white p-7 text-[#101c32] sm:p-9" aria-live="polite" data-testid="exam-card" style={{ "--z": "translateX(10px)", "--czas": "240ms" } as CSSProperties}><p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-[#34415f]">{t("exam.cardLabel")}</p><h3 className="mt-4 max-w-[20ch] font-display text-[clamp(1.7rem,3vw,2.6rem)] font-semibold leading-[1.05] tracking-[-0.025em]">{t(`exam.questions.${exam}.title`)}</h3><p className="mt-5 text-[0.8125rem] leading-[1.7] text-[#30394d]">{t(`exam.questions.${exam}.body`)}</p><div className="mt-6 border-t border-[#ccd3e3] pt-5"><p className="text-[0.75rem] font-semibold text-[#26314b]">{t("exam.prepare")}</p><p className="mt-2 text-[0.75rem] leading-[1.6] text-[#384258]">{t(`exam.questions.${exam}.prepare`)}</p></div></article></div>
  );
}

/** Kalkulator oceny na dyplomie. */
export function DyplomKalkulator() {
  const t = useTranslations("diplomaLive");
  const [grades, setGrades] = useState<Record<GradeKey, number>>({ studies: 4, promoter: 4, reviewer: 4, examOne: 4, examTwo: 4, examThree: 4 });
  const score = useMemo(() => {
    const reviewAverage = (grades.promoter + grades.reviewer) / 2;
    const examAverage = (grades.examOne + grades.examTwo + grades.examThree) / 3;
    return grades.studies * 0.6 + reviewAverage * 0.2 + examAverage * 0.2;
  }, [grades]);

  const setGrade = (key: GradeKey, value: string) => {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) setGrades((current) => ({ ...current, [key]: Math.min(5, Math.max(2, parsed)) }));
  };

  return (
    <div><div className="grid gap-px bg-border-medium sm:grid-cols-2 lg:grid-cols-3">{(["studies", "promoter", "reviewer", "examOne", "examTwo", "examThree"] as GradeKey[]).map((key) => <label key={key} className="bg-bg-surface p-5 text-[0.75rem] font-semibold text-ink-secondary"><span className="block min-h-[38px] leading-[1.5]">{t(`calculator.fields.${key}`)}</span><input aria-label={t(`calculator.fields.${key}`)} type="number" min="2" max="5" step="0.5" value={grades[key]} onChange={(event) => setGrade(key, event.target.value)} className="mt-3 min-h-12 w-full rounded-lg border border-border-medium bg-bg-surface px-4 font-display text-[1.25rem] font-semibold text-ink-primary outline-none focus:border-accent focus:ring-2 focus:ring-accent-glow" /></label>)}</div><div className="mt-5 flex flex-col justify-between gap-5 bg-[#0e332c] p-6 text-white sm:flex-row sm:items-center"><div><p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-white/55">{t("calculator.resultLabel")}</p><p className="mt-2 text-[0.75rem] leading-[1.55] text-white/65">{t("calculator.resultNote")}</p></div><output className="shrink-0 font-display text-[3rem] font-semibold leading-none text-[#8ff0d4] tabular-nums" data-testid="diploma-score">{score.toFixed(2)}</output></div><p className="mt-5 text-[0.75rem] leading-[1.6] text-ink-tertiary">{t("calculator.disclaimer")}</p></div>
  );
}
