"use client";

import { useId, useMemo, useState, type CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowRight, CaretDown, MagnifyingGlass } from "@phosphor-icons/react";
import { Link } from "@/i18n/navigation";
import { organizations, type Organization } from "@/lib/organizations";
import { COUNTS, FILTERS, LINK_ICONS, matchesFilter, OrgMark, type Filter } from "./wspolne";
import styles from "../Organizacje.module.css";

/** Bez wielkości liter i polskich znaków: „łańcuch” znajdzie też „lancuch”. */
const normalize = (s: string) =>
  s
    .toLowerCase()
    .replace(/ł/g, "l")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "");

/**
 * Katalog organizacji: filtry, wyszukiwarka i lista rozwijanych wierszy.
 * Reszta strony renderuje się na serwerze (OrganizacjeContent.tsx).
 */
export function OrganizacjeKatalog() {
  const t = useTranslations("organizacje");
  const tc = useTranslations("common");
  const locale = useLocale() === "en" ? "en" : "pl";
  const searchId = useId();
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = normalize(query.trim());
    return organizations.filter((o) => {
      if (!matchesFilter(o, filter)) return false;
      if (!q) return true;
      // Każde słowo zapytania musi zaczynać któreś słowo wpisu - „ai” trafia
      // w „AI4Business”, ale nie w środek „szkolenia” czy „działa”.
      const words = normalize([o.name, o.unit ?? "", o.desc[locale], ...o.topics].join(" ")).split(/[^a-z0-9]+/);
      return q.split(/\s+/).every((term) => words.some((w) => w.startsWith(term)));
    });
  }, [filter, query, locale]);

  const reset = () => {
    setFilter("all");
    setQuery("");
  };

  const metaLine = (o: Organization) =>
    [o.kind === "kolo" ? t("catalog.kindClub") : t("catalog.kindOrg"), o.unit, o.campus === "jelenia-gora" ? t("catalog.campusJg") : null]
      .filter(Boolean)
      .join(" · ");

  return (
    <>
      <div className={styles.controls}>
        <fieldset className={styles.filters}>
          <legend className="sr-only">{t("catalog.filterLegend")}</legend>
          {FILTERS.map((f) => (
            <label key={f} className={styles.filter} data-checked={filter === f ? "true" : undefined}>
              <input
                type="radio"
                name="org-filter"
                value={f}
                checked={filter === f}
                onChange={() => setFilter(f)}
                className={styles.filterInput}
              />
              {t(`catalog.${f}`)}
              <span className={styles.filterCount} aria-hidden="true">
                {COUNTS[f]}
              </span>
            </label>
          ))}
        </fieldset>

        <div className={styles.search}>
          <label htmlFor={searchId} className={styles.searchLabel}>
            {t("catalog.searchLabel")}
          </label>
          <div className={styles.searchBox}>
            <MagnifyingGlass size={18} aria-hidden="true" />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("catalog.searchPlaceholder")}
              autoComplete="off"
              className={styles.searchInput}
            />
          </div>
        </div>
      </div>

      <p className={styles.status} role="status">
        {t("catalog.results", { count: results.length })}
      </p>

      {results.length > 0 ? (
        // Klucz z filtra: zmiana zakładki odtwarza wejście wierszy,
        // a pisanie w wyszukiwarce już nie (żeby lista nie migała).
        <ol key={filter} className={styles.list}>
          {results.map((o, i) => (
            <li key={o.id} className={styles.row} style={{ "--i": i } as CSSProperties}>
              <details id={`org-${o.id}`}>
                <summary className={styles.summary}>
                  <OrgMark o={o} size="sm" />
                  <span>
                    <span className={styles.name}>{o.name}</span>
                    <span className={styles.meta}>{metaLine(o)}</span>
                  </span>
                  <CaretDown size={18} weight="bold" aria-hidden="true" className={styles.caret} />
                </summary>
                <div className={styles.body}>
                  {/* IKSS i BIT: pełny opis jest w dużej karcie wyżej, tu jedno zdanie i odsyłacz. */}
                  {o.feature ? (
                    <p className={styles.desc}>
                      {o.feature.teaser[locale]}{" "}
                      <a href={`#jednostka-${o.id}`} className="font-semibold text-accent underline underline-offset-4">
                        {t("catalog.featureMore")}
                        <span aria-hidden="true"> ↑</span>
                      </a>
                    </p>
                  ) : (
                    <p className={styles.desc}>{o.desc[locale]}</p>
                  )}
                  {(o.links.length > 0 || o.internalHref) && (
                    <div className={styles.links}>
                      {o.internalHref && (
                        <Link href={o.internalHref} className={styles.chip}>
                          {t("catalog.internal")}
                          <ArrowRight size={14} weight="bold" aria-hidden="true" />
                        </Link>
                      )}
                      {o.links.map((l) => {
                        const Glyph = LINK_ICONS[l.kind];
                        return (
                          <a
                            key={l.url}
                            href={l.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={styles.chip}
                          >
                            <Glyph size={16} aria-hidden="true" />
                            {t(`links.${l.kind}`)}
                            <span className="sr-only">
                              {" "}
                              {o.name}, {tc("newTab")}
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ol>
      ) : (
        <div className={styles.empty}>
          <p className="m-0">{t("catalog.empty")}</p>
          <button type="button" onClick={reset} className={styles.resetBtn}>
            {t("catalog.reset")}
          </button>
        </div>
      )}
    </>
  );
}
