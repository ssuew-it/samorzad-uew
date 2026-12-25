import Image from "next/image";
import { useTranslations } from "next-intl";
import { ArrowRight } from "@phosphor-icons/react/ssr";
import { Link } from "@/i18n/navigation";
import { projectLogos, wallFrames, type ProjectLogo as ProjectLogoData } from "@/lib/photos";
import { ProjectLogo } from "../ProjectLogo";
import type { HeroFrame } from "@/lib/hero-frames";
import { HeroTicker } from "./HeroTicker";
import { HeroName } from "./HeroName";
import { PauzaPozaEkranem } from "./PauzaPozaEkranem";
import type { Termin } from "@/lib/terminy";
import styles from "./HeroWall.module.css";

/**
 * Hero: ściana kadrów z życia Samorządu, obrócona w przestrzeni.
 *
 * Decyzja zamawiającego, podjęta świadomie po kilku podejściach do hero.
 * Wzorzec pochodzi z sekcji z opiniami klientów - my kładziemy w nim ZDJĘCIA,
 * bo Samorząd nie ma klientów wystawiających gwiazdki, tylko dorobek.
 *
 * RZECZY, KTÓRE ROBIMY INACZEJ NIŻ WZORZEC - i dlaczego:
 *
 * 1. Kolor i motyw. Wzorzec jest fioletowo-indygowy na czerni; my bierzemy
 *    wszystko z tokenów, więc hero zmienia się razem z przełącznikiem motywu
 *    tak samo jak reszta serwisu.
 * 2. TRZY kolumny, nie cztery. Przy czterech każda była tak wąska, że kadr
 *    przestawał cokolwiek pokazywać - zostawał pasek koloru.
 * 2b. KADRY NIE SĄ RÓWNE i tak ma być. Wcześniej każde zdjęcie było przycięte
 *    do pionu 4:5, żeby kafle się zgadzały - a to psuło kompozycję kadru.
 *    Teraz każde zachowuje swoje proporcje, a kolumny są nierówne.
 * 3. Ściana NIE ZATRZYMUJE SIĘ pod kursorem. Wzorzec ją zatrzymuje, ale wtedy
 *    jedno przypadkowe przejechanie myszą po drodze do menu zamraża pierwszy
 *    ekran i wygląda jak zawieszenie strony.
 * 4. Ściana jest DEKORACJĄ dla czytnika ekranu (`aria-hidden`). Kilkadziesiąt
 *    opisów „zdjęcie z życia Samorządu" to nie dostępność, tylko hałas -
 *    znaczenie niesie tekst obok, a zdjęcia niosą je dla oka.
 * 5. Etykieta „Oficjalny serwis" ustąpiła paskowi z danymi, które SAME SIĘ
 *    ZMIENIAJĄ - pod ścianą, nie nad nią. Napis, który wygląda tak samo przy
 *    każdym wejściu, nic nie wnosi po drugim razie.
 */

/** Trzy kolumny; na najwęższych ekranach CSS chowa trzecią. */
const COLUMNS = 3;

/**
 * Kadry widoczne przy wejściu, osobno dla każdej kolumny. Druga jedzie w dół,
 * więc startuje przesunięta i na telefonie pokazuje najpierw trzeci kadr.
 * Trzeciej kolumny telefon nie pokazuje, dlatego tam wszystko ładuje się leniwie.
 */
const OD_RAZU = [[0, 1], [1, 2], []];
/** Najwyższy priorytet: pierwszy widoczny kadr w kolumnie. */
const PIERWSZY = [0, 2];

/**
 * Wysokość logotypu w rzędzie projektów: równe POLE, nie równa wysokość.
 * Przy równej wysokości kwadratowe znaki (Bal, Mosty) były maleńkie, a szerokie
 * napisy (TEDx, GradUEtion) zajmowały pół rzędu - optycznie nierówno.
 */
function logoHeight(logo: ProjectLogoData) {
  const ratio = logo.light.width / logo.light.height;
  return Math.round(Math.min(32, Math.max(14, Math.sqrt(1600 / ratio))));
}

/** Rozkład kadrów po kolumnach - na zmianę, żeby sąsiednie się nie powtarzały. */
function toColumns(frames: HeroFrame[]): HeroFrame[][] {
  const columns: HeroFrame[][] = Array.from({ length: COLUMNS }, () => []);
  frames.forEach((frame, i) => columns[i % COLUMNS].push(frame));
  return columns;
}

export function HeroWall({ sesje }: { sesje: Termin[] }) {
  const t = useTranslations("heroWall");
  const columns = toColumns(wallFrames);

  return (
    <section className={styles.hero} aria-labelledby="home-hero-title">
      <div className={styles.inner}>
        <div className={styles.copy}>
          <h1 id="home-hero-title" className={styles.title}>
            <HeroName text={t("titleStrong")} />{" "}
            <span className={styles.titleMuted}>{t("titleMuted")}</span>
          </h1>

          {/* Hasło Samorządu jako podpis pod nazwą - te trzy słowa są jego
              własne i mówią o nim więcej niż zdanie opisowe. */}
          <p className={styles.motto}>{t("motto")}</p>
          <p className={styles.lead}>{t("lead")}</p>

          {/* Dwie główne ścieżki: sprawa studenta i poznanie Samorządu. */}
          <div className={styles.actions}>
            <Link href="/dla-studenta" className={styles.ctaPrimary}>
              {t("ctaPrimary")}
              <ArrowRight size={18} weight="bold" aria-hidden="true" />
            </Link>
            <Link href="/o-nas" className={styles.ctaSecondary}>
              {t("ctaSecondary")}
              <ArrowRight size={17} weight="bold" aria-hidden="true" />
            </Link>
          </div>

          {/* Logotypy projektów: co robimy, w jednym spojrzeniu, i skrót do
              każdego projektu. Szare, w kolorze po najechaniu - nie konkurują
              z nagłówkiem. Na telefonie ukryte: tam pod tekstem jest już
              ściana zdjęć, a każdy dodatkowy rząd to dłuższe przewijanie. */}
          <div className={styles.projects}>
            <p id="hero-projects" className={styles.projectsLabel}>
              {t("projectsLabel")}
            </p>
            <ul className={styles.projectsList} aria-labelledby="hero-projects">
              {projectLogos.map((logo) => (
                <li key={logo.key}>
                  <Link href={`/nasze-projekty#projekt-${logo.key}`} className={styles.projectLink}>
                    <ProjectLogo logo={logo} height={36} alt={logo.name} className={styles.projectLogo} style={{ height: logoHeight(logo) }} />
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {/*
          Pole animacji nie ma własnego tła, ramki ani zaokrągleń - kadry mają
          unosić się nad tłem sekcji. Wygaszenie brzegów robi maska na treści,
          a nie nałożone prostokąty z gradientem, które zdradzałyby krawędź.
        */}
        <div className={styles.field} aria-hidden="true">
          <PauzaPozaEkranem />
          <div className={styles.stage}>
            {columns.map((column, index) => (
              <div key={index} className={styles.column} data-column={index + 1}>
                <div className={styles.track}>
                  {/* Lista leci dwa razy - to jest cały mechanizm bezszwowej
                      pętli: przesuwamy o połowę wysokości i wracamy. Na telefonie
                      pętli nie ma, więc CSS chowa kopie (`data-copy`). */}
                  {[...column, ...column].map((frame, i) => (
                    <div key={i} className={styles.card} data-copy={i >= column.length || undefined}>
                      {/*
                        `width`/`height` z manifestu, nie `fill`. Każdy kadr ma
                        własne proporcje - przy `fill` kontener musiałby je
                        narzucić, czyli znów przycinaliśmy zdjęcie pod siatkę.
                        Podane wymiary pozwalają przeglądarce zarezerwować
                        miejsce, więc ściana nie skacze przy doładowaniu.
                      */}
                      <Image
                        src={frame.src}
                        alt=""
                        width={frame.width}
                        height={frame.height}
                        // Kadry widoczne od razu po wejściu ładują się od razu, a nie
                        // leniwie: przy leniwym ładowaniu przeglądarka czekała z nimi
                        // na układ obróconej sceny i największy element strony (LCP)
                        // pojawiał się po ok. 5 s (Lighthouse, 15.11.2026).
                        {...(OD_RAZU[index].includes(i)
                          ? { loading: "eager" as const, fetchPriority: i === PIERWSZY[index] ? ("high" as const) : ("auto" as const) }
                          : {})}
                        sizes="(max-width: 700px) 50vw, (max-width: 1000px) 34vw, 340px"
                        className={styles.cardImage}
                      />
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <HeroTicker sesje={sesje} />
    </section>
  );
}
