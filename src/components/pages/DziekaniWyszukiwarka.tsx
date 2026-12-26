"use client";

import { useId, useMemo, useState } from "react";
import { m } from "motion/react";
import { useTranslations } from "next-intl";
import { MagnifyingGlass, X } from "@phosphor-icons/react";
import { useReducedMotion } from "@/lib/use-reduced-motion";
import { Duty } from "../people/OfficeHours";
import { EmailLink, Portrait } from "../people/OsobaUczelni";
import { viceDeans } from "@/lib/people";
import type { Dyzur } from "@/lib/dyzury";
import { foldProgramme, programmeMatches } from "@/lib/programmes";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Wyszukiwarka kierunku i karty Prodziekanów, które się po niej układają.
 * Reszta strony renderuje się na serwerze (DziekaniContent.tsx).
 */
export function DziekaniWyszukiwarka({ dyzury }: { dyzury: Dyzur[] }) {
  const reduce = useReducedMotion();
  const t = useTranslations("dziekani");

  const [query, setQuery] = useState("");
  const inputId = useId();
  const statusId = useId();
  const programmes = useMemo(
    () => viceDeans.flatMap((p) => (t.raw(`kierunki.${p.key}`) as string[]).map((programme) => ({ key: p.key, name: p.name, programme }))),
    [t],
  );
  const active = foldProgramme(query).length >= 2;
  const matches = useMemo(() => {
    if (!active) return [];
    // Pełna nazwa wybiera jeden kierunek, nawet gdy jest fragmentem innych
    // („Zarządzanie” vs „Zarządzanie projektami”).
    const exact = programmes.filter((p) => foldProgramme(p.programme) === foldProgramme(query));
    return exact.length ? exact : programmes.filter((p) => programmeMatches(p.programme, query));
  }, [active, programmes, query]);
  const matchedKeys = new Set(matches.map((m) => m.key));
  const single = matches.length === 1 ? matches[0] : null;

  const finderStatus = !active
    ? t("finder.hint")
    : single
      ? t("finder.resultOne", { programme: single.programme, name: single.name })
      : matches.length
        ? t("finder.resultMany", { count: matches.length })
        : t("finder.none");

  return (
    <>
      <div className="mt-12 max-w-[640px]" role="search">
        <label htmlFor={inputId} className="text-[0.8125rem] font-semibold text-ink-primary">
          {t("finder.label")}
        </label>
        <div className="mt-2 flex min-h-14 items-center gap-3 rounded-xl border border-border-medium bg-bg-surface px-4 transition-[border-color] duration-200 focus-within:border-accent has-[input:focus-visible]:outline-3 has-[input:focus-visible]:outline-offset-3 has-[input:focus-visible]:outline-accent has-[input:focus-visible]:outline-solid">
          <MagnifyingGlass size={20} className="shrink-0 text-ink-tertiary" aria-hidden="true" />
          <input
            id={inputId}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("finder.placeholder")}
            autoComplete="off"
            spellCheck={false}
            aria-describedby={statusId}
            className="min-w-0 flex-1 bg-transparent py-3 text-[1rem] text-ink-primary outline-none placeholder:text-ink-tertiary focus-visible:outline-none! [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="-mr-2 inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-ink-tertiary transition-colors hover:bg-bg-elevated hover:text-ink-primary"
            >
              <X size={18} aria-hidden="true" />
              <span className="sr-only">{t("finder.clear")}</span>
            </button>
          )}
        </div>
        <p id={statusId} aria-live="polite" className="mt-3 min-h-[1.5em] text-pretty text-[0.875rem] leading-[1.55] text-ink-secondary">
          {finderStatus}
        </p>
        {matches.length > 1 && (
          <ul aria-label={t("finder.suggestions")} className="mt-3 flex flex-wrap gap-2">
            {matches.map((m) => (
              <li key={`${m.key}-${m.programme}`}>
                <button
                  type="button"
                  onClick={() => setQuery(m.programme)}
                  className="inline-flex min-h-10 items-center rounded-full border border-border-medium bg-bg-surface px-4 text-[0.875rem] text-ink-primary transition-[background-color,border-color,transform] duration-150 ease-out hover:border-accent hover:bg-accent-glow active:scale-[0.97] motion-reduce:active:scale-100"
                >
                  {m.programme}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
        {/* Pasujący Prodziekan przesuwa się na początek - na telefonie od razu pod polem. */}
        {[...viceDeans].sort((a, b) => Number(matchedKeys.has(b.key)) - Number(matchedKeys.has(a.key))).map((p, i) => {
          const state = !active || matches.length === 0 ? "idle" : matchedKeys.has(p.key) ? "match" : "dim";
          const hits = new Set(matches.filter((m) => m.key === p.key).map((m) => m.programme));
          return (
            <m.div
              key={p.key}
              layout={!reduce}
              initial={reduce ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={reduce ? { duration: 0 } : { duration: 0.5, delay: Math.min(i, 4) * 0.08, ease: EASE, layout: { duration: 0.45, ease: EASE } }}
              className="h-full"
            >
              <article
                data-state={state}
                className="relative flex h-full flex-col rounded-2xl border border-border-subtle bg-bg-surface p-5 transition-[background-color,transform,border-color,box-shadow] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group/card data-[state=dim]:scale-[0.985] data-[state=dim]:bg-bg-base data-[state=match]:border-accent data-[state=match]:shadow-[0_0_0_4px_var(--accent-glow)] motion-reduce:transition-none motion-reduce:data-[state=dim]:scale-100"
              >
                <span
                  aria-hidden={state !== "match"}
                  className={`absolute -top-3 left-5 rounded-full bg-accent px-2.5 py-1 font-mono text-[0.75rem] uppercase tracking-[0.08em] text-bg-base transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${state === "match" ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-1 opacity-0"}`}
                >
                  {t("finder.yours")}
                </span>
                <div className="flex items-start gap-4">
                  <Portrait photo={p.photo} name={p.name} role={t("prodziekanRole")} className="w-[88px] transition-[filter,opacity] duration-300 group-data-[state=dim]/card:opacity-60 group-data-[state=dim]/card:grayscale motion-reduce:transition-none" sizes="88px" />
                  <div className="min-w-0 pt-1">
                    <h3 className="text-balance font-display text-[1.125rem] font-semibold leading-[1.25] tracking-[-0.01em] text-ink-primary">{p.name}</h3>
                    <p className="mt-1 text-[0.875rem] leading-[1.5] text-ink-secondary">{t("prodziekanRole")}</p>
                    {p.email && <EmailLink email={p.email} small />}
                  </div>
                </div>
                <Duty slots={dyzury.filter((d) => d.person === p.key)} compact />
                <ul className="mt-5 flex flex-col gap-0.5 border-t border-border-subtle pt-4">
                  {(t.raw(`kierunki.${p.key}`) as string[]).map((programme) => (
                    <li
                      key={programme}
                      className={`-mx-2 rounded-md px-2 py-0.5 text-[0.8125rem] leading-[1.5] transition-colors duration-200 ${hits.has(programme) ? "bg-accent-glow font-semibold text-ink-primary" : state === "dim" ? "text-ink-tertiary" : "text-ink-secondary"}`}
                    >
                      {programme}
                    </li>
                  ))}
                </ul>
              </article>
            </m.div>
          );
        })}
      </div>
    </>
  );
}
