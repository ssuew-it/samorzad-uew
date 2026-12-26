import { useTranslations } from "next-intl";
import { ArrowRight, CaretDown, FileText, Megaphone } from "@phosphor-icons/react/ssr";
import { Link } from "@/i18n/navigation";
import { ScrollReveal } from "../ScrollReveal";
import { HubNav } from "../HubNav";
import { RIGHT_KEYS as rightKeys } from "@/lib/prawa-studenta";
import { PrawaSelektor, PrawaWybor, PrawoArtykul } from "./prawa/PrawaWybor";
import { articleId, RIGHT_ICONS } from "./prawa/wspolne";
import styles from "./PrawaStudenta.module.css";

const BROKEN_STEPS = ["describe", "match", "write"] as const;

/**
 * Regulamin studiów Uczelni (BIP) i ustawa Prawo o szkolnictwie wyższym i nauce.
 * Ustawa: aktualny tekst jednolity (Dz.U. 2026 poz. 1362, z nowelizacją
 * Dz.U. 2025 poz. 1864) z oficjalnego API Sejmu - wcześniej stał tu tekst
 * pierwotny z 2018 r., bez kilkudziesięciu późniejszych zmian.
 */
const REGULAMIN_STUDIOW_PDF = "https://bip.ue.wroc.pl/download/attachment/3457/uczelniany-regulaminu-studiow-od-roku-akademickiego-2025_2026.pdf";
const USTAWA_PDF = "https://api.sejm.gov.pl/eli/acts/DU/2026/1362/text.pdf";

export function PrawaStudentaContent() {
  const t = useTranslations("prawaStudenta");

  return (
    <PrawaWybor>
      <HubNav items={rightKeys.map((k) => ({ id: articleId(k), label: t(`rights.${k}.short`) }))} label={t("sectionIndex")} />

      {/* Wstęp + „Gdy ktoś łamie Twoje prawa” - obok siebie, bo osoba z problemem
          szuka drogi wyjścia od razu, a nie w FAQ na samym dole. */}
      <section className="section-padding" aria-labelledby="prawa-lista-heading">
        <div className={`mx-auto max-w-[1200px] ${styles.introGrid}`}>
          <ScrollReveal>
            <p className="text-[0.75rem] font-medium uppercase tracking-[0.08em] text-accent">{t("eyebrow")}</p>
            <h2
              id="prawa-lista-heading"
              className="mt-3 max-w-[22ch] font-display text-[clamp(1.75rem,3.4vw,2.75rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary"
            >
              {t("heading")}
            </h2>
            <p className="mt-4 max-w-[60ch] text-[1.0625rem] leading-[1.75] text-ink-secondary">{t("intro")}</p>
          </ScrollReveal>

          <ScrollReveal delay={0.1}>
            <aside className={styles.broken} aria-labelledby="prawa-broken-heading">
              <h3 id="prawa-broken-heading" className={styles.brokenHeading}>
                {t("broken.heading")}
              </h3>
              <ol className={styles.brokenSteps}>
                {BROKEN_STEPS.map((step, i) => (
                  <li key={step} className={styles.brokenStep}>
                    <span className={styles.brokenNo} aria-hidden="true">
                      {i + 1}
                    </span>
                    <span>
                      <span className={styles.brokenTitle}>{t(`broken.steps.${step}.title`)}</span>
                      <span className={styles.brokenDesc}>{t(`broken.steps.${step}.desc`)}</span>
                    </span>
                  </li>
                ))}
              </ol>
              <Link href="/rzecznik-praw-studenta" className={styles.brokenCta}>
                <Megaphone size={18} weight="regular" aria-hidden="true" />
                {t("broken.cta")}
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </Link>
            </aside>
          </ScrollReveal>
        </div>
      </section>

      {/* Selektor: od sytuacji do paragrafu. Sytuacje są zbudowane wyłącznie
          z treści siedmiu praw poniżej - nie obiecujemy niczego, czego tam nie ma. */}
      <section className={`section-padding pt-0 ${styles.selectorSection}`} aria-labelledby="prawa-selector-heading">
        <div className="mx-auto max-w-[1200px]">
          <PrawaSelektor />
        </div>
      </section>

      {/* Siedem praw - jedna kolumna, ikona z lewej. */}
      <section className="section-padding pt-0" aria-labelledby="prawa-kodeks-heading">
        <div className="mx-auto max-w-[1200px]">
          <h2 id="prawa-kodeks-heading" className={styles.codeHeading}>
            {t("codeHeading")}
          </h2>
          <ol className={styles.code}>
            {rightKeys.map((key) => {
              const RightIcon = RIGHT_ICONS[key];
              return (
              <PrawoArtykul key={key} right={key}>
                <span className={styles.articleRef} aria-hidden="true">
                  <RightIcon size={40} weight="light" />
                </span>
                <div className={styles.articleBody}>
                  <h3 className={styles.articleTitle}>{t(`rights.${key}.title`)}</h3>
                  <p className={styles.articleDesc}>{t(`rights.${key}.desc`)}</p>
                  <details className={styles.expl}>
                    <summary className={styles.explSummary}>
                      {t("expandLabel")}
                      <CaretDown size={12} weight="bold" aria-hidden="true" className={styles.explCaret} />
                    </summary>
                    <p className={styles.explText}>{t(`rights.${key}.expl`)}</p>
                  </details>
                </div>
              </PrawoArtykul>
              );
            })}
          </ol>

          <ScrollReveal>
            <div className="mt-12 flex flex-col gap-4 sm:flex-row sm:flex-wrap">
              <a
                href={REGULAMIN_STUDIOW_PDF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-lg bg-accent px-7 text-base font-medium text-bg-base transition-[background-color,transform] duration-150 ease-out hover:bg-accent-dim active:scale-[0.97]"
              >
                <FileText size={20} weight="regular" aria-hidden="true" />
                {t("ctaRegulamin")}
              </a>
              <a
                href={USTAWA_PDF}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-border-strong px-7 text-base font-medium text-ink-primary transition-colors hover:border-border-soft hover:bg-bg-elevated"
              >
                <FileText size={20} weight="regular" aria-hidden="true" />
                {t("ctaPdf")}
              </a>
              <Link
                href="/rzecznik-praw-studenta"
                className="inline-flex h-12 items-center gap-2 rounded-lg border border-border-strong px-7 text-base font-medium text-ink-primary transition-colors hover:border-border-soft hover:bg-bg-elevated"
              >
                <Megaphone size={20} weight="regular" aria-hidden="true" />
                {t("ctaRzecznik")}
              </Link>
              <Link
                href="/dla-studenta"
                className="inline-flex h-12 items-center gap-1.5 px-3 text-base font-medium text-accent transition-colors hover:text-accent-dim"
              >
                {t("ctaBack")}
                <ArrowRight size={18} weight="regular" aria-hidden="true" />
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </PrawaWybor>
  );
}
