import { useTranslations } from "next-intl";
import { ArrowUpRight, Paperclip } from "@phosphor-icons/react/dist/ssr";
import type { Zalacznik } from "@/lib/zalaczniki";
import { LangBadgeLink } from "./LangBadgeLink";
import styles from "./Zalaczniki.module.css";

/**
 * Załączniki dokumentu (uchwały, zarządzenia) w jednym cichym rzędzie pod
 * tytułem: „Załącznik nr 1”, „Załącznik nr 2”… Jak przy samym dokumencie:
 * na /en główny link to tłumaczenie, a plakietka obok - polski oryginał.
 *
 * `of` - dopowiedzenie dla czytnika ekranu („do uchwały 45/2024-25”), żeby
 * link nie był anonimowym „Załącznik nr 1” wyrwanym z listy.
 */
export function Zalaczniki({ items, of, locale, className = "" }: { items?: Zalacznik[]; of: string; locale: "pl" | "en"; className?: string }) {
  const tc = useTranslations("common");
  if (!items?.length) return null;
  return (
    <ul className={`${styles.list} ${className}`}>
      {items.map((a) => {
        const main = (locale === "en" && a.hrefEn) || a.href;
        const other = a.hrefEn ? (locale === "en" ? a.href : a.hrefEn) : undefined;
        const name = tc("attachment", { n: a.n });
        return (
          <li key={a.n} className={styles.item}>
            <a href={main} target="_blank" rel="noopener noreferrer" className={styles.link}>
              <Paperclip size={15} weight="regular" aria-hidden="true" className="shrink-0" />
              {name}
              <span className="sr-only">
                {" "}
                {of} ({tc("newTab")})
              </span>
              <ArrowUpRight size={14} weight="bold" aria-hidden="true" className="shrink-0" />
            </a>
            {other ? (
              <LangBadgeLink
                small
                href={other}
                locale={locale}
                label={`${name} ${of} ${tc(locale === "en" ? "inPolishOriginal" : "inEnglish")} (${tc("newTab")})`}
              />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
