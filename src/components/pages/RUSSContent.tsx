import { useTranslations } from "next-intl";
import type { Osoba } from "@/lib/sklady";
import type { RussMeeting, RussResolution } from "@/lib/russ";
import { documents as docManifest } from "@/lib/documents";
import { SectionRail } from "../SectionRail";
import { RUSSLawa } from "./RUSSLawa";
import { RUSSObrady } from "./RUSSObrady";
import styles from "./RUSS.module.css";

/**
 * RUSS jako ORGAN KOLEGIALNY: ława mandatów, rytm obrad i prawa studenta.
 *
 * Dusza strony: Rada to nie piętnaście osobnych osób, tylko jedno ciało, które
 * głosuje. Dlatego skład jest pokazany jak schemat sali obrad - półkole 15
 * miejsc, z numerami odpowiadającymi liście nazwisk. Miejsca zajmują się po
 * kolei przy przewijaniu (CSS, view()), jak sala przed posiedzeniem, a
 * wskazanie nazwiska podświetla jego miejsce.
 *
 * Wszystkie liczby wynikają z danych albo z regulaminu, nie z wyobraźni:
 * - 15 miejsc: Regulamin organizacyjny RUSS, § 2 ust. 1;
 * - obsadzone miejsca: długość listy w people.ts (braki = wakaty);
 * - kworum: większość regulaminowego składu, § 2 ust. 3;
 * - miesiące obrad: „co najmniej raz w miesiącu, poza lipcem, sierpniem i
 *   wrześniem", § 2 ust. 8.
 */

const pad2 = (n: number) => String(n).padStart(2, "0");

interface RUSSContentProps {
  /** Z zakładki „Składy”, w kolejności miejsc. */
  members: Osoba[];
  /** Z zakładki „Posiedzenia RUSS”, od najwcześniejszego. */
  meetings: RussMeeting[];
  /** Z zakładki „Uchwały RUSS”, od najnowszej. */
  resolutions: RussResolution[];
  /** Data z serwera (strefa Polski) - pierwszy podział na najbliższe i minione. */
  serverToday: string;
}

export function RUSSContent({ members, meetings, resolutions, serverToday }: RUSSContentProps) {
  const t = useTranslations("russ");

  const competencies = t.raw("competencies") as string[];
  const rights = t.raw("rights") as { title: string; body: string; ref: string }[];

  return (
    <>
      <SectionRail ids={["kompetencje", "sklad", "obrady"]} label={t("railLabel")} />

      {/* Kompetencje */}
      <section
        id="kompetencje"
        className="section-padding scroll-mt-20"
        aria-labelledby="russ-intro-heading"
      >
        <div className={`mx-auto max-w-[1200px] ${styles.intro}`}>
          <div>
            <h2 id="russ-intro-heading" className={styles.h2}>
              {t("introHeading")}
            </h2>
            <p className={styles.introBody}>{t("introBody")}</p>
          </div>
          <div>
            <p className={styles.listLabel}>{t("competenciesLabel")}</p>
            <ol className={styles.competencies}>
              {competencies.map((c, i) => (
                <li key={c}>
                  <span className={styles.compNo} aria-hidden="true">
                    {pad2(i + 1)}
                  </span>
                  <span>{c}</span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* Skład - ława */}
      <section
        id="sklad"
        className={`section-padding scroll-mt-20 ${styles.chamberSection}`}
        aria-labelledby="russ-members-heading"
      >
        <div className="mx-auto max-w-[1200px]">
          <div className={styles.chamberHead}>
            <h2 id="russ-members-heading" className={styles.h2}>
              {t("membersHeading")}
            </h2>
            <p className={styles.term}>{t("termEyebrow")}</p>
          </div>

          <RUSSLawa members={members} />
        </div>
      </section>

      {/* Obrady */}
      <section
        id="obrady"
        className="section-padding scroll-mt-20"
        aria-labelledby="russ-sessions-heading"
      >
        <div className="mx-auto max-w-[1200px]">
          <h2 id="russ-sessions-heading" className={styles.h2}>
            {t("sessionsHeading")}
          </h2>

          <RUSSObrady
            meetings={meetings}
            resolutions={resolutions}
            serverToday={serverToday}
            folder={docManifest.russResolutions}
            regulation={docManifest.regulacje.russ}
          />

          <div className={styles.rights}>
            <h3 className={styles.h3}>{t("rightsHeading")}</h3>
            <ul className={styles.rightsList}>
              {rights.map((r) => (
                <li key={r.title}>
                  <p className={styles.rightTitle}>{r.title}</p>
                  <p className={styles.rightBody}>{r.body}</p>
                  <p className={styles.rightRef}>{r.ref}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </>
  );
}
