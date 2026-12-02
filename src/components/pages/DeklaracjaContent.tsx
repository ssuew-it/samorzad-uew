import { useLocale, useTranslations } from "next-intl";
import type { KontaktDostepnosci } from "@/lib/deklaracja-kontakt";
import { ScrollReveal } from "../ScrollReveal";
import { LegalSections, LegalSummary, formatLegal, type LegalSection } from "./LegalSections";

/**
 * Deklaracja dostępności w układzie ustawowego wzoru: zakres i daty, status,
 * treści niedostępne, ułatwienia, kontakt, procedura, budynek, aplikacje.
 * Opis budynku L i procedura za deklaracją Uczelni (uew.pl, 4.11.2026).
 *
 * Osoba kontaktowa nie jest wpisana w teksty: sekcja ma miejsca {name},
 * {role}, {email} i {phone}, a dane przychodzą z magazynu, który superadmin
 * zmienia w Strefie Działacza (deklaracja-kontakt-store.ts).
 *
 * Przy każdym przeglądzie: uruchom `npm run test:a11y` i zaktualizuj daty
 * w `deklaracja.facts` - data przeglądu ma odpowiadać faktycznemu testowi.
 */
export function DeklaracjaContent({ kontakt }: { kontakt: KontaktDostepnosci }) {
  const t = useTranslations("deklaracja");
  const locale = useLocale() === "en" ? "en" : "pl";
  const facts = t.raw("facts") as string[];
  const pola: Record<string, string> = {
    name: kontakt.name,
    role: (locale === "en" && kontakt.role.en) || kontakt.role.pl,
    email: kontakt.email,
    phone: kontakt.phone,
  };
  // Teksty są surowe (t.raw), więc miejsca na dane wstawiamy sami.
  const wstaw = (s: string) => s.replace(/\{(name|role|email|phone)\}/g, (_, k: string) => pola[k]);
  const sections = (t.raw("sections") as LegalSection[]).map((s) => ({
    ...s,
    blocks: s.blocks.map((b) => ("p" in b && typeof b.p === "string" ? { ...b, p: wstaw(b.p) } : b)),
  }));

  return (
    <section className="section-padding" aria-label={t("metaTitle")}>
      <div className="mx-auto flex max-w-[760px] flex-col gap-10">
        <ScrollReveal>
          <LegalSummary title={t("factsTitle")}>
            {facts.map((f) => (
              <p key={f}>{formatLegal(f)}</p>
            ))}
          </LegalSummary>
        </ScrollReveal>
        <LegalSections sections={sections} />
      </div>
    </section>
  );
}
