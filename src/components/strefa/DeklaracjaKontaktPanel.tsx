"use client";

import { useId, useState, useTransition, type ChangeEvent, type FormEvent } from "react";
import { CheckCircle, WarningCircle } from "@phosphor-icons/react";
import { saveKontaktDostepnosci, type KontaktActionResult } from "@/app/actions/deklaracja";
import type { BladKontaktu, KontaktDostepnosci } from "@/lib/deklaracja-kontakt";

export interface DeklaracjaKontaktLabels {
  name: string;
  rolePl: string;
  roleEn: string;
  roleEnHint: string;
  email: string;
  phone: string;
  phoneHint: string;
  preview: string;
  /** Zdanie z Deklaracji z miejscami {name}, {role}, {email}, {phone}. */
  previewText: string;
  save: string;
  saving: string;
  saved: string;
  errors: Record<BladKontaktu | "forbidden" | "notConfigured" | "write", string>;
}

type Pole = "name" | "rolePl" | "roleEn" | "email" | "phone";

const FIELD =
  "mt-2 block min-h-12 w-full max-w-[520px] rounded-lg border border-border-strong bg-bg-surface px-3 text-[0.9375rem] text-ink-primary aria-[invalid=true]:border-red-500 focus-visible:[outline:3px_solid_var(--accent)] focus-visible:[outline-offset:3px]";
const BTN_PRIMARY =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg bg-accent px-4 text-[0.875rem] font-medium text-bg-base transition-[background-color,transform] duration-150 ease-out hover:bg-accent-dim active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50 motion-reduce:transition-none motion-reduce:active:scale-100";

/** Które pole podświetlić przy błędzie z serwera. */
const POLE_BLEDU: Partial<Record<BladKontaktu, Pole>> = { name: "name", role: "rolePl", email: "email", phone: "phone" };

/**
 * Formularz osoby kontaktowej z Deklaracji dostępności (tylko superadmin).
 * Podgląd pod polami pokazuje zdanie dokładnie tak, jak stanie w Deklaracji.
 */
export function DeklaracjaKontaktPanel({ initial, labels, canWrite }: { initial: KontaktDostepnosci; labels: DeklaracjaKontaktLabels; canWrite: boolean }) {
  const id = useId();
  const [v, setV] = useState({ name: initial.name, rolePl: initial.role.pl, roleEn: initial.role.en, email: initial.email, phone: initial.phone });
  const [result, setResult] = useState<KontaktActionResult | null>(null);
  const [pending, start] = useTransition();

  const blad = result && !result.ok ? result.error : null;
  const zlePole = blad && blad in POLE_BLEDU ? POLE_BLEDU[blad as BladKontaktu] : null;

  const zmien = (pole: Pole) => (e: ChangeEvent<HTMLInputElement>) => {
    setV((s) => ({ ...s, [pole]: e.target.value }));
    setResult(null);
  };

  const wyslij = (e: FormEvent) => {
    e.preventDefault();
    start(async () => {
      setResult(await saveKontaktDostepnosci({ name: v.name, role: { pl: v.rolePl, en: v.roleEn }, email: v.email, phone: v.phone }));
    });
  };

  const pole = (key: Pole, label: string, opts: { hint?: string; type?: string; autoComplete?: string } = {}) => {
    const fid = `${id}-${key}`;
    const hid = opts.hint ? `${fid}-hint` : undefined;
    const eid = zlePole === key ? `${fid}-err` : undefined;
    return (
      <div>
        <label htmlFor={fid} className="block text-[0.9375rem] font-medium text-ink-primary">
          {label}
        </label>
        {opts.hint ? (
          <p id={hid} className="mt-1 text-[0.8125rem] leading-[1.5] text-ink-secondary">
            {opts.hint}
          </p>
        ) : null}
        <input
          id={fid}
          type={opts.type ?? "text"}
          autoComplete={opts.autoComplete ?? "off"}
          value={v[key]}
          onChange={zmien(key)}
          disabled={!canWrite || pending}
          aria-invalid={zlePole === key || undefined}
          aria-describedby={[hid, eid].filter(Boolean).join(" ") || undefined}
          className={FIELD}
        />
        {eid && blad ? (
          <p id={eid} className="mt-1.5 text-[0.8125rem] text-red-700 dark:text-red-400">
            {labels.errors[blad]}
          </p>
        ) : null}
      </div>
    );
  };

  const podglad = labels.previewText
    .replace("{name}", v.name.trim() || "…")
    .replace("{role}", v.rolePl.trim() || "…")
    .replace("{email}", v.email.trim() || "…")
    .replace("{phone}", v.phone.trim() || "…");

  return (
    <form onSubmit={wyslij} className="flex flex-col gap-6" noValidate>
      {pole("name", labels.name, { autoComplete: "name" })}
      {pole("rolePl", labels.rolePl)}
      {pole("roleEn", labels.roleEn, { hint: labels.roleEnHint })}
      {pole("email", labels.email, { type: "email", autoComplete: "email" })}
      {pole("phone", labels.phone, { type: "tel", hint: labels.phoneHint, autoComplete: "tel" })}

      <div className="max-w-[640px] border-l-2 border-accent bg-bg-surface px-5 py-4">
        <p className="font-mono text-[0.75rem] uppercase tracking-[0.08em] text-ink-secondary">{labels.preview}</p>
        <p className="mt-2 text-[0.9375rem] leading-[1.7] text-ink-primary">{podglad.replace(/\*\*/g, "")}</p>
      </div>

      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={!canWrite || pending} aria-busy={pending} className={BTN_PRIMARY}>
          {pending ? labels.saving : labels.save}
        </button>
        <div role="status">
          {result?.ok ? (
            <p className="flex items-center gap-2 text-[0.9375rem] text-emerald-700 dark:text-emerald-400">
              <CheckCircle size={18} weight="fill" aria-hidden="true" />
              {labels.saved}
            </p>
          ) : null}
        </div>
        <div role="alert">
          {blad && !zlePole ? (
            <p className="flex items-center gap-2 text-[0.9375rem] text-red-700 dark:text-red-400">
              <WarningCircle size={18} weight="fill" aria-hidden="true" />
              {labels.errors[blad]}
            </p>
          ) : null}
        </div>
      </div>
    </form>
  );
}
