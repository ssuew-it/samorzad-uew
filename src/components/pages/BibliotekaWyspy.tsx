"use client";

import { useState } from "react";
import { Zmiana } from "../Zmiana";
import { useTranslations } from "next-intl";
import {
  ArrowDown,
  ArrowRight,
  ArrowSquareOut,
  BookOpenText,
  Books,
  Check,
  Desktop,
  DoorOpen,
  GraduationCap,
  IdentificationCard,
  Info,
  MagnifyingGlass,
  Path,
  Student,
} from "@phosphor-icons/react";
import { librarySources } from "@/lib/living-documents";

/**
 * Interaktywne kawałki strony „Biblioteka”.
 * Reszta strony renderuje się na serwerze (BibliotekaContent.tsx).
 */

type TaskKey = "register" | "find" | "borrow" | "return" | "digital" | "study" | "clearance" | "research";

type LocationKey = "magazine" | "floor" | "onsite";

type TimeKey = "open" | "closed";

const tasks: Array<{ key: TaskKey; icon: typeof Books; href: string }> = [
  { key: "register", icon: IdentificationCard, href: librarySources.registration },
  { key: "find", icon: MagnifyingGlass, href: librarySources.catalogue },
  { key: "borrow", icon: BookOpenText, href: librarySources.catalogue },
  { key: "return", icon: ArrowDown, href: librarySources.faq },
  { key: "digital", icon: Desktop, href: librarySources.eResources },
  { key: "study", icon: DoorOpen, href: librarySources.cabins },
  { key: "clearance", icon: GraduationCap, href: librarySources.faq },
  { key: "research", icon: Student, href: librarySources.bibliography },
];

/** Wybór zadania i trzy kroki do wykonania. */
export function BibliotekaZadania() {
  const t = useTranslations("libraryLive");
  const [activeTask, setActiveTask] = useState<TaskKey>("find");
  const selectedTask = tasks.find((task) => task.key === activeTask) ?? tasks[1];
  const taskSteps = t.raw(`tasks.${activeTask}.steps`) as string[];

  return (
    <div className="mt-10 grid min-w-0 gap-8 lg:grid-cols-[minmax(285px,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
      <div className="border-y border-border-medium" role="group" aria-label={t("task.ariaLabel")}>
        {tasks.map((task, index) => { const Icon = task.icon; const active = activeTask === task.key; return <button key={task.key} type="button" aria-pressed={active} onClick={() => setActiveTask(task.key)} className="library-task-button library-motion group grid min-h-[76px] w-full grid-cols-[34px_minmax(0,1fr)_22px] items-center gap-3 border-b border-border-subtle px-2 py-3 text-left last:border-b-0 sm:px-4"><Icon size={20} weight={active ? "fill" : "duotone"} className={active ? "text-accent" : "text-ink-tertiary"} aria-hidden="true" /><span><span className="block text-[0.875rem] font-semibold leading-[1.4] text-ink-primary">{t(`tasks.${task.key}.label`)}</span><span className={`mt-1 block font-mono text-[0.75rem] ${active ? "text-ink-secondary" : "text-ink-tertiary"}`}>{String(index + 1).padStart(2, "0")}</span></span><ArrowRight size={18} weight="bold" className={`transition-transform ${active ? "translate-x-1 text-accent" : "text-ink-tertiary group-hover:translate-x-1"}`} aria-hidden="true" /></button>; })}
      </div>
      <div className="min-h-[570px] min-w-0" aria-live="polite"><Zmiana as="article" klucz={activeTask} z="translateY(10px)" do="translateY(-6px)" className="min-h-[570px] bg-bg-elevated p-6 sm:p-9">
        <p className="flex items-center gap-2 font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent"><Path size={17} weight="duotone" aria-hidden="true" />{t("task.path")}</p>
        <h3 className="mt-5 max-w-[18ch] text-balance font-display text-[clamp(1.9rem,3.4vw,3.2rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink-primary">{t(`tasks.${activeTask}.title`)}</h3>
        <p className="mt-5 max-w-[68ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t(`tasks.${activeTask}.summary`)}</p>
        <ol className="mt-8 grid gap-px bg-border-medium sm:grid-cols-3">{taskSteps.map((step, index) => <li key={step} className="bg-bg-surface p-5"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#d6f5df] text-[0.75rem] font-bold text-[#07503b] dark:bg-[#114b37] dark:text-[#9af0bb]">{index + 1}</span><p className="mt-4 text-[0.8125rem] font-medium leading-[1.6] text-ink-secondary">{step}</p></li>)}</ol>
        <p className="mt-7 flex items-start gap-3 border-y border-border-medium py-4 text-[0.8125rem] leading-[1.6] text-ink-secondary"><Info size={18} weight="fill" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" />{t(`tasks.${activeTask}.note`)}</p>
        <a href={selectedTask.href} target="_blank" rel="noopener noreferrer" className="library-motion mt-7 inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base hover:bg-accent-dim">{t(`tasks.${activeTask}.cta`)}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" /></a>
      </Zmiana></div>
    </div>
  );
}

/** Skąd odebrać książkę - zależnie od miejsca i godziny. */
export function BibliotekaTrasa() {
  const t = useTranslations("libraryLive");
  const [location, setLocation] = useState<LocationKey>("magazine");
  const [time, setTime] = useState<TimeKey>("open");
  const routeKey = location === "floor" ? `${location}.${time}` : location;
  const routeSteps = t.raw(`copyRouter.routes.${routeKey}.steps`) as string[];

  return (
    <div className="min-w-0 bg-bg-surface p-5 sm:p-8">
      <fieldset><legend className="text-[0.8125rem] font-semibold text-ink-primary">{t("copyRouter.locationLegend")}</legend><div className="mt-3 grid gap-px bg-border-medium sm:grid-cols-3">{(["magazine", "floor", "onsite"] as LocationKey[]).map((key) => <button key={key} type="button" aria-pressed={location === key} onClick={() => setLocation(key)} className="library-choice library-motion min-h-14 bg-bg-surface px-4 py-3 text-left text-[0.8125rem] font-semibold text-ink-primary">{t(`copyRouter.locations.${key}`)}</button>)}</div></fieldset>
      {location === "floor" ? <fieldset className="mt-6"><legend className="text-[0.8125rem] font-semibold text-ink-primary">{t("copyRouter.timeLegend")}</legend><div className="mt-3 inline-grid grid-cols-2 gap-px bg-border-medium">{(["open", "closed"] as TimeKey[]).map((key) => <button key={key} type="button" aria-pressed={time === key} onClick={() => setTime(key)} className="library-choice library-motion min-h-12 bg-bg-surface px-5 text-[0.8125rem] font-semibold text-ink-primary">{t(`copyRouter.times.${key}`)}</button>)}</div></fieldset> : null}
      <div className="mt-7 border-t-2 border-[#187859] pt-6" aria-live="polite"><p className="font-mono text-[0.75rem] font-medium uppercase tracking-[0.08em] text-[#08704f] dark:text-[#8ae9b3]">{t("copyRouter.routeLabel")}</p><Zmiana klucz={routeKey} ><h3 className="mt-3 text-balance font-display text-[clamp(1.55rem,2.5vw,2.2rem)] font-semibold leading-[1.08] tracking-[-0.025em] text-ink-primary">{t(`copyRouter.routes.${routeKey}.title`)}</h3><ol className="mt-5 border-y border-border-medium">{routeSteps.map((step, index) => <li key={step} className="grid grid-cols-[32px_minmax(0,1fr)] gap-3 border-b border-border-subtle py-3.5 last:border-b-0"><span className="font-mono text-[0.75rem] font-semibold text-[#08704f] dark:text-[#8ae9b3]">0{index + 1}</span><span className="text-[0.8125rem] leading-[1.6] text-ink-secondary">{step}</span></li>)}</ol><p className="mt-5 flex items-start gap-3 text-[0.8125rem] font-medium leading-[1.6] text-ink-primary"><Check size={18} weight="bold" className="mt-0.5 shrink-0 text-[#08704f] dark:text-[#8ae9b3]" aria-hidden="true" />{t(`copyRouter.routes.${routeKey}.result`)}</p></Zmiana></div>
    </div>
  );
}
