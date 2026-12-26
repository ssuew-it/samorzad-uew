import Image from "next/image";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, ArrowUpRight } from "@phosphor-icons/react/ssr";
import { Link } from "@/i18n/navigation";
import type { Osoba } from "@/lib/sklady";
import { UEW_ORGS_PAGE, organizations } from "@/lib/organizations";
import { ContactCard } from "../ContactCard";
import { ScrollReveal } from "../ScrollReveal";
import { Sygnet3D } from "../Sygnet3D";
import { OrganizacjeKatalog } from "./organizacje/OrganizacjeKatalog";
import { COUNTS, LINK_ICONS, OrgMark } from "./organizacje/wspolne";
import styles from "./Organizacje.module.css";

/**
 * Grafika hero: szklana sieć połączonych węzłów (Higgsfield), z tej samej
 * serii co reszta strony. Obiekt-symbol, bez ludzi; jasna i ciemna wersja.
 */
export function OrganizacjeHeroArt() {
  return (
    <div className={styles.art} aria-hidden="true">
      <Image
        src="/photos/organizacje/siec.webp"
        alt=""
        width={900}
        height={1125}
        priority
        sizes="(max-width: 767px) 80vw, 420px"
        className={styles.artImg}
      />
    </div>
  );
}

export function OrganizacjeContent({ prLead }: { prLead?: Osoba }) {
  const t = useTranslations("organizacje");
  const tc = useTranslations("common");
  const locale = useLocale() === "en" ? "en" : "pl";

  const withUs = organizations.filter((o) => o.ssuew);

  return (
    <>
      {/* Jednostki Organizacyjne Samorządu Studenckiego: IKSS i BIT w dużych kartach, na samej górze. */}
      <section className="section-padding" aria-labelledby="org-with-us-heading">
        <div className="mx-auto max-w-[1200px]">
          <ScrollReveal>
            <h2
              id="org-with-us-heading"
              className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary"
            >
              {t("withUs.heading")}
            </h2>
            <p className="mt-3 max-w-[62ch] text-[1.0625rem] leading-[1.7] text-ink-secondary">{t("withUs.lead")}</p>
          </ScrollReveal>

          <ul className={styles.units}>
            {withUs.map((o) => (
              <li key={o.id} id={`jednostka-${o.id}`} className={`${styles.unit} scroll-mt-28`}>
                {o.feature ? (
                  <span className={styles.unitWatermark} aria-hidden="true">
                    {o.feature.short}
                  </span>
                ) : null}
                <div className={styles.unitHead}>
                  <OrgMark o={o} size="lg" />
                  {o.feature ? <span className={styles.unitShort}>{o.feature.short}</span> : null}
                </div>
                <h3 className={styles.unitName}>{o.name}</h3>
                <p className={styles.unitDesc}>{o.desc[locale]}</p>

                {o.feature ? (
                  <>
                    <dl className={styles.unitFacts}>
                      {o.feature.facts.map((f) => (
                        <div key={f.value} className={styles.unitFact}>
                          <dt className={styles.unitFactLabel}>{f.label[locale]}</dt>
                          <dd className={styles.unitFactValue}>{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className={styles.unitProjectsLabel}>{t("withUs.projects")}</p>
                    <ul className={styles.unitProjects}>
                      {o.feature.projects.map((name) => (
                        <li key={name}>{name}</li>
                      ))}
                    </ul>
                  </>
                ) : null}

                <div className={styles.unitLinks}>
                  {o.links.map((l) => {
                    const LinkIcon = LINK_ICONS[l.kind];
                    const primary = l.kind === "www";
                    return (
                      <a
                        key={l.url}
                        href={l.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={primary ? styles.unitLinkPrimary : styles.unitLinkIcon}
                      >
                        <LinkIcon size={18} weight={primary ? "bold" : "regular"} aria-hidden="true" />
                        {primary ? (
                          <>
                            {t("links.www")}
                            <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
                          </>
                        ) : null}
                        <span className="sr-only">
                          {primary ? "" : t(`links.${l.kind}`)} {o.name}, {tc("newTab")}
                        </span>
                      </a>
                    );
                  })}
                </div>
              </li>
            ))}
          </ul>

          {/* Samorząd nie jest w katalogu: to ustawowa reprezentacja studentów, nie organizacja. */}
          <ScrollReveal>
            <aside className={styles.statutory} aria-labelledby="org-statutory-heading">
              <Sygnet3D className={styles.statutoryMark} />
              <div>
                <p id="org-statutory-heading" className={styles.statutoryEyebrow}>
                  {t("withUs.statutoryEyebrow")}
                </p>
                <p className={styles.statutoryText}>{t("statutoryNote")}</p>
                <Link href="/o-nas" className={styles.withUsLink}>
                  {t("catalog.internal")}
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </Link>
              </div>
            </aside>
          </ScrollReveal>
        </div>
      </section>

      {/* Katalog: filtry + wyszukiwarka + lista rozwijanych wierszy. */}
      <section className="section-padding pt-0" aria-labelledby="org-catalog-heading">
        <div className="mx-auto max-w-[1200px]">
          <h2
            id="org-catalog-heading"
            className="font-display text-[clamp(1.6rem,3vw,2.4rem)] font-semibold leading-[1.15] tracking-[-0.02em] text-ink-primary"
          >
            {t("catalog.heading")}
          </h2>
          <p className="mt-3 max-w-[64ch] text-[1.0625rem] leading-[1.7] text-ink-secondary">
            {t("catalog.lead", { orgs: COUNTS.organizacja, clubs: COUNTS.kolo })}
          </p>

          <OrganizacjeKatalog />

          <div className={styles.source}>
            <p className="m-0 max-w-[70ch]">{t("catalog.source")}</p>
            <a href={UEW_ORGS_PAGE} target="_blank" rel="noopener noreferrer" className={styles.sourceLink}>
              {t("catalog.sourceLink")}
              <ArrowUpRight size={14} weight="bold" aria-hidden="true" />
              <span className="sr-only">{tc("newTab")}</span>
            </a>
          </div>

          <ScrollReveal delay={0.1}>
            <div className="mt-14 flex flex-col items-start gap-6 rounded-2xl border border-border-subtle bg-bg-surface p-8 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="max-w-[26ch] font-display text-[clamp(1.5rem,2.6vw,2rem)] font-semibold leading-[1.2] tracking-[-0.02em] text-ink-primary">
                  {t("ctaHeading")}
                </h2>
                <p className="mt-2 max-w-[52ch] text-[0.9375rem] leading-[1.6] text-ink-secondary">{t("ctaBody")}</p>
              </div>
              {prLead ? (
                <ContactCard
                  className="w-full sm:w-auto sm:min-w-[360px]"
                  label={t("ctaContact")}
                  name={prLead.name}
                  role={prLead.role[locale]}
                  email={prLead.email}
                  photo={prLead.photo}
                />
              ) : null}
            </div>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
