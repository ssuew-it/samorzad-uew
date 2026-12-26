"use client";

import { useMemo, useSyncExternalStore } from "react";
import { LinkSimple } from "@phosphor-icons/react";
import { isRightKey, type RightKey } from "@/lib/prawa-studenta";
import { ContactForm, type ContactFormField, type ContactFormLabels } from "../ContactForm";
import { ScrollReveal } from "../ScrollReveal";
import styles from "./Rzecznik.module.css";

export interface TematSprawy {
  note: string;
  subject: string;
}

/** Parametr `?sprawa=` z adresu; na serwerze i przy hydratacji pusty. */
function useCaseParam(): string | null {
  const search = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("popstate", onChange);
      return () => window.removeEventListener("popstate", onChange);
    },
    () => window.location.search,
    () => "",
  );
  return new URLSearchParams(search).get("sprawa");
}

/**
 * Formularz do Rzecznika. Z Praw studenta przychodzi `?sprawa=`: przyjmujemy
 * wyłącznie znany klucz, a treść tematu składa serwer z tłumaczeń - nic z adresu
 * nie trafia do formularza wprost.
 */
export function RzecznikFormularz({
  heading,
  lead,
  formNote,
  contactEmail,
  fields,
  labels,
  tematy,
}: {
  heading: string;
  lead: string;
  formNote: string;
  contactEmail: string;
  fields: ContactFormField[];
  labels: ContactFormLabels;
  tematy: Record<RightKey, TematSprawy>;
}) {
  const caseParam = useCaseParam();
  const topic = isRightKey(caseParam) ? tematy[caseParam] : null;
  const prefill = useMemo(() => (topic ? { subject: topic.subject } : undefined), [topic]);

  return (
    <>
      <ScrollReveal>
        <h2
          id="rzecznik-form-heading"
          className="font-display text-[clamp(1.5rem,2.8vw,2.25rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-ink-primary"
        >
          {heading}
        </h2>
        <p className="mt-4 max-w-[52ch] text-[1.0625rem] leading-[1.75] text-ink-secondary">{lead}</p>
        {topic && (
          <p className={styles.topic} role="status">
            <LinkSimple size={18} weight="bold" aria-hidden="true" />
            {topic.note}
          </p>
        )}
      </ScrollReveal>

      <ScrollReveal delay={0.1}>
        <ContactForm
          kind="rzecznik"
          fields={fields}
          labels={labels}
          contactEmail={contactEmail}
          extraNote={formNote}
          extraHiddenFields={{ source: "rzecznik" }}
          prefill={prefill}
        />
      </ScrollReveal>
    </>
  );
}
