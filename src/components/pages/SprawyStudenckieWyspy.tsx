"use client";

import { useMemo, useState } from "react";
import { Zmiana } from "../Zmiana";
import { useTranslations } from "next-intl";
import {
  ArrowRight,
  ArrowSquareOut,
  Buildings,
  Certificate,
  ChatCircleDots,
  Check,
  Copy,
  FileText,
  Gavel,
  IdentificationCard,
  MagnifyingGlass,
  Path,
  UsersThree,
} from "@phosphor-icons/react";
import { Link } from "@/i18n/navigation";
import { viceDeans } from "@/lib/people";
import { programmeMatches } from "@/lib/programmes";
import { deanInfopack, deanOfficeSources } from "@/lib/living-documents";

/**
 * Interaktywne kawałki strony „Sprawy studenckie”.
 * Reszta strony renderuje się na serwerze (SprawyStudenckieContent.tsx).
 */

type MatterKey = "information" | "certificate" | "documents" | "application" | "unresolved" | "summons";

type DoorKey = "office" | "application" | "viceDean" | "dean";

interface Matter {
  key: MatterKey;
  door: DoorKey;
  icon: typeof Buildings;
  href?: string;
}

const matters: Matter[] = [
  { key: "information", door: "office", icon: ChatCircleDots },
  { key: "certificate", door: "office", icon: Certificate },
  { key: "documents", door: "office", icon: IdentificationCard },
  { key: "application", door: "application", icon: FileText, href: "/infopacki/podania" },
  { key: "unresolved", door: "viceDean", icon: UsersThree },
  { key: "summons", door: "dean", icon: Gavel },
];

interface ProgrammeOwner {
  key: "turowska" | "werenska" | "bobowski";
  name: string;
  email?: string;
  role: "dean" | "viceDean";
}

/** Wybór sprawy i ścieżka, od czego zacząć. */
export function SprawyWybor() {
  const t = useTranslations("studentMattersLive");
  const [activeKey, setActiveKey] = useState<MatterKey>("information");
  const active = matters.find((matter) => matter.key === activeKey) ?? matters[0];
  const steps = t.raw(`matters.${active.key}.steps`) as string[];
  const prepare = t.raw(`matters.${active.key}.prepare`) as string[];

  return (
    <div className="mt-10 grid min-w-0 grid-cols-1 gap-8 lg:grid-cols-[minmax(285px,0.72fr)_minmax(0,1.28fr)] lg:gap-12">
      <div className="border-y border-border-medium" role="group" aria-label={t("router.ariaLabel")}>{matters.map((matter, index) => { const Icon = matter.icon; const isActive = matter.key === active.key; return <button key={matter.key} type="button" aria-pressed={isActive} onClick={() => setActiveKey(matter.key)} className="matter-button matters-motion group grid min-h-[82px] w-full grid-cols-[34px_minmax(0,1fr)_22px] items-center gap-3 border-b border-border-subtle px-2 py-3 text-left last:border-b-0 sm:px-4"><Icon size={20} weight={isActive ? "fill" : "duotone"} className={isActive ? "text-accent" : "text-ink-tertiary"} aria-hidden="true" /><span><span className="block text-[0.875rem] font-semibold leading-[1.4] text-ink-primary">{t(`matters.${matter.key}.label`)}</span><span className={`mt-1 block text-[0.75rem] ${isActive ? "text-ink-secondary" : "text-ink-tertiary"}`}>{String(index + 1).padStart(2, "0")} · {t(`doors.${matter.door}`)}</span></span><ArrowRight size={18} weight="bold" className={`transition-transform ${isActive ? "translate-x-1 text-accent" : "text-ink-tertiary group-hover:translate-x-1"}`} aria-hidden="true" /></button>; })}</div>
      <div className="min-h-[650px] min-w-0" aria-live="polite"><Zmiana as="article" klucz={active.key} className="min-h-[650px] bg-bg-surface"><header className="flex flex-wrap items-center justify-between gap-3 border-b border-border-medium bg-bg-elevated px-5 py-4 sm:px-7"><p className="font-mono text-[0.75rem] font-medium text-ink-secondary">{t("router.firstDoor")}</p><span className="inline-flex items-center gap-2 text-[0.75rem] font-semibold text-[#0f654d] dark:text-[#7fe1ba]"><Buildings size={16} weight="fill" aria-hidden="true" />{t(`doors.${active.door}`)}</span></header><div className="p-6 sm:p-9"><h3 className="max-w-[20ch] text-balance font-display text-[clamp(1.9rem,3.4vw,3.2rem)] font-semibold leading-[1.04] tracking-[-0.03em] text-ink-primary">{t(`matters.${active.key}.title`)}</h3><p className="mt-5 max-w-[68ch] text-pretty text-[0.9375rem] leading-[1.75] text-ink-secondary">{t(`matters.${active.key}.summary`)}</p><div className="mt-7 bg-[#102d53] p-5 text-white sm:p-7"><p className="flex items-center gap-2 text-[0.8125rem] font-semibold text-[#8dd8ff]"><Path size={19} weight="duotone" aria-hidden="true" />{t("router.path")}</p><ol className="mt-5 grid gap-px bg-white/18 sm:grid-cols-3">{steps.map((step, stepIndex) => <li key={step} className="bg-[#102d53] p-4"><span className="flex h-7 w-7 items-center justify-center rounded-full bg-[#62c7ff] text-[0.75rem] font-bold text-[#08203d]">{stepIndex + 1}</span><p className="mt-4 text-[0.75rem] font-medium leading-[1.5] text-white/86">{step}</p></li>)}</ol></div><h4 className="mt-8 text-[0.8125rem] font-semibold text-ink-primary">{t("router.prepare")}</h4><ul className="mt-3 border-y border-border-medium">{prepare.map((item) => <li key={item} className="flex gap-3 border-b border-border-subtle py-3.5 last:border-b-0"><Check size={17} weight="bold" className="mt-0.5 shrink-0 text-accent" aria-hidden="true" /><span className="text-[0.8125rem] leading-[1.6] text-ink-secondary">{item}</span></li>)}</ul><div className="mt-7 flex flex-wrap gap-3">{active.href ? <Link href={active.href} className="matters-motion inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base hover:bg-accent-dim">{t(`matters.${active.key}.cta`)}<ArrowRight size={18} weight="bold" aria-hidden="true" /></Link> : <a href={deanOfficeSources.current} target="_blank" rel="noopener noreferrer" className="matters-motion inline-flex min-h-12 items-center gap-3 rounded-lg bg-accent px-5 py-3 text-[0.875rem] font-semibold text-bg-base hover:bg-accent-dim">{t("router.openOffice")}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" /></a>}<a href={deanInfopack} target="_blank" rel="noopener noreferrer" className="matters-motion inline-flex min-h-12 items-center gap-3 rounded-lg border border-border-medium px-5 py-3 text-[0.875rem] font-semibold text-ink-primary hover:bg-bg-elevated">{t("router.openInfopack")}<ArrowSquareOut size={18} weight="bold" aria-hidden="true" /></a></div></div></Zmiana></div>
    </div>
  );
}

/** Wyszukiwarka Prodziekana po kierunku. */
export function SprawyKierunek() {
  const t = useTranslations("studentMattersLive");
  const td = useTranslations("dziekani");
  const [programmeQuery, setProgrammeQuery] = useState("");
  const owners: ProgrammeOwner[] = useMemo(() => [
    ...viceDeans.map((person) => ({ ...person, role: "viceDean" as const })) as ProgrammeOwner[],
  ], []);
  const normalizedQuery = programmeQuery.trim().toLocaleLowerCase();
  const matches = normalizedQuery.length < 2 ? [] : owners.flatMap((owner) => {
    const programmes = td.raw(`kierunki.${owner.key}`) as string[];
    return programmes.filter((programme) => programmeMatches(programme, programmeQuery)).map((programme) => ({ ...owner, programme }));
  });

  return (
    <div><label htmlFor="programme-search" className="text-[0.8125rem] font-semibold text-ink-primary">{t("programme.searchLabel")}</label><div className="mt-3 flex min-h-14 items-center gap-3 border-b-2 border-ink-primary bg-bg-surface px-4"><MagnifyingGlass size={21} className="shrink-0 text-ink-tertiary" aria-hidden="true" /><input id="programme-search" value={programmeQuery} onChange={(event) => setProgrammeQuery(event.target.value)} placeholder={t("programme.placeholder")} className="min-w-0 flex-1 bg-transparent py-4 text-[0.9375rem] text-ink-primary outline-none placeholder:text-ink-tertiary" /></div><div className="mt-5 min-h-[240px]" aria-live="polite">{normalizedQuery.length < 2 ? <p className="border-y border-border-medium py-5 text-[0.8125rem] leading-[1.6] text-ink-tertiary">{t("programme.hint")}</p> : matches.length ? <ul className="border-y border-border-medium">{matches.map((match) => <li key={`${match.key}-${match.programme}`} className="grid gap-4 border-b border-border-subtle py-5 last:border-b-0 sm:grid-cols-[minmax(0,1fr)_minmax(220px,0.72fr)]"><div><p className="text-[0.9375rem] font-semibold text-ink-primary">{match.programme}</p><p className="mt-1 text-[0.75rem] text-ink-tertiary">{match.role === "dean" ? t("programme.dean") : t("programme.viceDean")}</p></div><div><p className="text-[0.8125rem] font-semibold text-ink-primary">{match.name}</p>{match.email ? <a href={`mailto:${match.email}`} className="mt-2 inline-block text-[0.75rem] font-medium text-accent hover:text-accent-dim">{match.email}</a> : null}</div></li>)}</ul> : <p className="border-y border-border-medium py-5 text-[0.8125rem] leading-[1.6] text-ink-secondary">{t("programme.noResult")} <a href={deanOfficeSources.current} target="_blank" rel="noopener noreferrer" className="font-semibold text-accent">{t("programme.checkSource")}</a></p>}</div></div>
  );
}

/** Przycisk kopiowania wzoru wiadomości. */
export function SprawyWzor({ mailTemplate }: { mailTemplate: string }) {
  const t = useTranslations("studentMattersLive");
  const [copied, setCopied] = useState(false);
  async function copyTemplate() {
    try {
      await navigator.clipboard.writeText(mailTemplate);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  }

  return (
    <button type="button" onClick={copyTemplate} className="matters-motion inline-flex min-h-10 items-center gap-2 rounded-lg border border-white/25 px-3 text-[0.75rem] font-semibold hover:bg-white/10">{copied ? <Check size={16} weight="bold" aria-hidden="true" /> : <Copy size={16} aria-hidden="true" />}{copied ? t("message.copied") : t("message.copy")}</button>
  );
}
