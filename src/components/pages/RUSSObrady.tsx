"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import { useLocale, useTranslations } from "next-intl";
import { ArrowUpRight, CaretDown, DownloadSimple } from "@phosphor-icons/react";
import { LangBadgeLink } from "../LangBadgeLink";
import { Zalaczniki } from "../Zalaczniki";
import { todayInWarsaw, type RussMeeting, type RussResolution } from "@/lib/russ";
import { formatBytes } from "@/lib/docMeta";
import styles from "./RUSS.module.css";

/** Rok akademicki: od października do września (indeksy miesięcy JS). */
const ACADEMIC_MONTHS = [9, 10, 11, 0, 1, 2, 3, 4, 5, 6, 7, 8];
const BREAK_MONTHS = new Set([6, 7, 8]);

/** Ile uchwał widać od razu; reszta pod „Pokaż wszystkie”. */
const RESOLUTIONS_VISIBLE = 6;

/** Plik albo folder z rejestru dokumentów (src/lib/documents.ts). */
interface Plik {
  href?: string;
  external?: boolean;
  bytes?: number;
}

interface RUSSObradyProps {
  /** Z zakładki „Posiedzenia RUSS”, od najwcześniejszego. */
  meetings: RussMeeting[];
  /** Z zakładki „Uchwały RUSS”, od najnowszej. */
  resolutions: RussResolution[];
  /** Data z serwera (strefa Polski) - pierwszy podział na najbliższe i minione. */
  serverToday: string;
  folder?: Plik;
  regulation?: Plik;
}

/** Rytm posiedzeń i rejestr uchwał - zależą od dzisiejszej daty w przeglądarce. */
export function RUSSObrady({ meetings, resolutions, serverToday, folder, regulation }: RUSSObradyProps) {
  const t = useTranslations("russ");
  const tc = useTranslations("common");
  const locale = useLocale();
  const lang = locale === "en" ? "en-GB" : "pl-PL";
  const loc = locale === "en" ? "en" : "pl";

  // Bieżący miesiąc dopiero po stronie przeglądarki: strona jest budowana
  // statycznie, więc data z serwera byłaby datą budowania, nie dzisiejszą.
  const [month, setMonth] = useState<number | null>(null);
  // Strona odświeża się co najwyżej co godzinę, więc data z serwera może być
  // wczorajsza; przeglądarka poprawia ją po załadowaniu.
  const [today, setToday] = useState(serverToday);
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      setMonth(new Date().getMonth());
      setToday(todayInWarsaw());
    });
    return () => cancelAnimationFrame(id);
  }, []);

  const monthName = (m: number) =>
    new Intl.DateTimeFormat(lang, { month: "short" }).format(new Date(2026, m, 15)).replace(".", "");
  const fmtDate = (d: string) =>
    new Intl.DateTimeFormat(lang, { day: "numeric", month: "long", year: "numeric" }).format(
      new Date(`${d}T12:00:00`),
    );
  // Pasek miesięcy pokazuje tylko bieżący rok akademicki (październik-wrzesień).
  const [ty, tm] = today.split("-").map(Number);
  const yearStart = `${tm >= 10 ? ty : ty - 1}-10-01`;
  const yearEnd = `${tm >= 10 ? ty + 1 : ty}-09-30`;
  const upcoming = meetings.filter((m) => m.date >= today);
  const protocols = meetings.filter((m) => m.date < today && m.protocolHref).reverse();
  const shownResolutions = resolutions.slice(0, RESOLUTIONS_VISIBLE);
  // Któraś uchwała ma wersję EN - wtedy każdy wiersz trzyma miejsce na plakietkę.
  const anyEn = resolutions.some((r) => r.hrefEn && r.href);
  const [showAllResolutions, setShowAllResolutions] = useState(false);
  const resolutionsPanel = useRef<HTMLDivElement>(null);
  // Zwinięcie długiej listy zostawiłoby czytelnika daleko pod panelem -
  // wracamy do jego nagłówka, ale tylko gdy ten zniknął z ekranu.
  const toggleResolutions = () => {
    if (showAllResolutions) {
      const top = resolutionsPanel.current?.getBoundingClientRect().top ?? 0;
      if (top < 0) {
        const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        resolutionsPanel.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
      }
    }
    setShowAllResolutions((v) => !v);
  };
  const moreResolutions = resolutions.slice(RESOLUTIONS_VISIBLE);
  const hasRegister = resolutions.length > 0 || protocols.length > 0;

  const meetingsByMonth = new Map<number, number[]>();
  for (const m of meetings.filter((x) => x.date >= yearStart && x.date <= yearEnd)) {
    const date = new Date(`${m.date}T12:00:00`);
    const list = meetingsByMonth.get(date.getMonth()) ?? [];
    list.push(date.getDate());
    meetingsByMonth.set(date.getMonth(), list);
  }

  return (
    <>
      <div className={styles.rhythm}>
        <div className={styles.rhythmHead}>
          <h3 className={styles.h3}>{t("rhythmTitle")}</h3>
          <p className={styles.rhythmBody}>{t("rhythmBody")}</p>
        </div>
        <ol className={styles.months}>
          {ACADEMIC_MONTHS.map((m, i) => {
            const off = BREAK_MONTHS.has(m);
            const days = meetingsByMonth.get(m);
            return (
              <li
                key={m}
                className={styles.month}
                data-break={off ? "true" : undefined}
                data-now={month === m ? "true" : undefined}
                style={{ "--i": i } as CSSProperties}
              >
                <span className={styles.monthName}>{monthName(m)}</span>
                <span className={styles.monthBar} aria-hidden="true" />
                <span className={styles.monthState}>
                  {off ? t("monthBreak") : t("monthSession")}
                  {month === m ? <span className={styles.nowTag}>{t("now")}</span> : null}
                </span>
                {days?.length ? (
                  <span className={styles.monthDays}>{days.sort((a, b) => a - b).join(", ")}</span>
                ) : null}
              </li>
            );
          })}
        </ol>
      </div>

      <div className={styles.sessionsGrid}>
        <div className={styles.panel}>
          <div className={styles.panelHead}>
            <h3 className={styles.h3}>{t("meetingsHeading")}</h3>
            {upcoming.length === 0 ? <p className={styles.chip}>{t("meetingsStatus")}</p> : null}
          </div>
          {upcoming.length > 0 ? (
            <ul className={styles.meetingList}>
              {upcoming.map((m) => (
                <li key={m.date + (m.time ?? "")}>
                  <span className={styles.meetingDate}>
                    <time dateTime={m.time ? `${m.date}T${m.time}` : m.date}>
                      {fmtDate(m.date)}
                      {m.time ? `, ${t("timeAt", { time: m.time })}` : ""}
                    </time>
                    {m.extraordinary ? <span className={styles.tag}>{t("extraordinary")}</span> : null}
                  </span>
                  {m.place ? <span className={styles.meetingNote}>{m.place[loc]}</span> : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className={styles.panelBody}>{t("meetingsSoon")}</p>
          )}
        </div>

        <div id="uchwaly" ref={resolutionsPanel} className={`${styles.panel} scroll-mt-24`}>
          <div className={styles.panelHead}>
            <h3 className={styles.h3}>{t("resolutionsTitle")}</h3>
            {!hasRegister && !folder?.href ? <p className={styles.chip}>{tc("comingSoon")}</p> : null}
          </div>
          {resolutions.length > 0 ? (
            <>
              <p className={styles.subhead}>{t("resolutionsLabel")}</p>
              <ul className={styles.docList}>
                {shownResolutions.map((r) => (
                  <ResolutionItem key={r.number} r={r} loc={loc} fmtDate={fmtDate} newTab={tc("newTab")} otherLabel={t(loc === "en" ? "otherLangPl" : "otherLangEn", { number: r.number })} reserveBadge={anyEn} />
                ))}
              </ul>
              {moreResolutions.length > 0 ? (
                <>
                  {/* Reszta listy rozwija się POD widocznymi uchwałami, a przycisk
                      jedzie na jej koniec i zmienia się w „Zwiń” - jak <details>
                      zostawiał „Pokaż wszystkie” nad rozwiniętą listą, wyglądało
                      to, jakby nic się nie stało. */}
                  <ul id="russ-more-resolutions" className={styles.docList} hidden={!showAllResolutions}>
                    {moreResolutions.map((r) => (
                      <ResolutionItem key={r.number} r={r} loc={loc} fmtDate={fmtDate} newTab={tc("newTab")} otherLabel={t(loc === "en" ? "otherLangPl" : "otherLangEn", { number: r.number })} reserveBadge={anyEn} />
                    ))}
                  </ul>
                  <button
                    type="button"
                    className={styles.moreToggle}
                    aria-expanded={showAllResolutions}
                    aria-controls="russ-more-resolutions"
                    onClick={toggleResolutions}
                  >
                    {showAllResolutions ? t("showLess") : t("showAll", { count: resolutions.length })}
                    <CaretDown size={16} weight="bold" aria-hidden="true" className={styles.moreCaret} />
                  </button>
                </>
              ) : null}
            </>
          ) : null}
          {protocols.length > 0 ? (
            <>
              <p className={styles.subhead}>{t("protocolsLabel")}</p>
              <ul className={styles.docList}>
                {protocols.map((m) => (
                  <li key={m.date + (m.time ?? "")}>
                    <a href={m.protocolHref} target="_blank" rel="noopener noreferrer" className={styles.docLink}>
                      <span>{t("protocolItem", { date: fmtDate(m.date) })}</span>
                      <ArrowUpRight size={16} weight="bold" aria-hidden="true" className="shrink-0" />
                      <span className="sr-only"> ({tc("newTab")})</span>
                    </a>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
          {folder?.href ? (
            <a
              href={folder.href}
              {...(folder.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}
              className={styles.panelLink}
            >
              {t("resolutionsLink")}
              <ArrowUpRight size={18} weight="bold" aria-hidden="true" />
              {folder.external ? <span className="sr-only"> ({tc("newTab")})</span> : null}
            </a>
          ) : null}
          {!hasRegister && !folder?.href ? <p className={styles.panelBody}>{t("resolutionsSoon")}</p> : null}
          {regulation?.href ? (
            <a href={regulation.href} download className={styles.regLink}>
              <DownloadSimple size={18} weight="regular" aria-hidden="true" />
              {t("regulationLink")}
              <span className={styles.regMeta}>
                PDF{regulation.bytes ? ` · ${formatBytes(regulation.bytes, locale)}` : ""}
              </span>
            </a>
          ) : null}
        </div>
      </div>
    </>
  );
}

function ResolutionItem({
  r,
  loc,
  fmtDate,
  newTab,
  otherLabel,
  reserveBadge,
}: {
  r: RussResolution;
  loc: "pl" | "en";
  fmtDate: (d: string) => string;
  newTab: string;
  otherLabel: string;
  /** Któraś uchwała w liście ma wersję EN - trzymaj miejsce, żeby strzałki stały równo. */
  reserveBadge: boolean;
}) {
  const t = useTranslations("russ");
  // Na /en główny link prowadzi do wersji angielskiej, jeśli jest.
  const main = (loc === "en" && r.hrefEn) || r.href;
  const other = r.hrefEn && r.href ? (loc === "en" ? r.href : r.hrefEn) : undefined;
  const body = (
    <>
      <span className="min-w-0">
        <span className={styles.docMeta}>
          {r.number} · {fmtDate(r.date)}
        </span>
        <span className={styles.docTitle}>{r.title[loc]}</span>
      </span>
      {main ? <ArrowUpRight size={16} weight="bold" aria-hidden="true" className="shrink-0" /> : null}
    </>
  );
  return (
    <li>
      <div className="flex items-stretch gap-3">
        {main ? (
          <a href={main} target="_blank" rel="noopener noreferrer" className={`${styles.docLink} min-w-0 flex-1`}>
            {body}
            <span className="sr-only"> ({newTab})</span>
          </a>
        ) : (
          <div className={`${styles.docLink} min-w-0 flex-1`} data-static="true">
            {body}
          </div>
        )}
        {other ? (
          <LangBadgeLink href={other} locale={loc} label={`${otherLabel} (${newTab})`} />
        ) : reserveBadge ? (
          <span aria-hidden="true" className="min-w-11 shrink-0" />
        ) : null}
      </div>
      <Zalaczniki items={r.attachments} of={t("attachmentOf", { number: r.number })} locale={loc} className={styles.attachList} />
    </li>
  );
}
