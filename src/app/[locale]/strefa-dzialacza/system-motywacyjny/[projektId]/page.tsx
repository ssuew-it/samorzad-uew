import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft } from "@phosphor-icons/react/ssr";
import { PageHero } from "@/components/PageHero";
import { PanelWyniki } from "@/components/sm/PanelWyniki";
import { PodgladMacierzy } from "@/components/sm/PodgladMacierzy";
import { ProjektForm } from "@/components/sm/ProjektForm";
import { PrzypomnijTeraz } from "@/components/sm/PrzypomnijTeraz";
import { PytaniaProjektu } from "@/components/sm/PytaniaProjektu";
import { RundaTestowa } from "@/components/sm/RundaTestowa";
import { SkladProjektu } from "@/components/sm/SkladProjektu";
import { UsunProjekt } from "@/components/sm/UsunProjekt";
import { StatusOkna } from "@/components/sm/StatusOkna";
import { WyborMiesiaca } from "@/components/sm/WyborMiesiaca";
import { Link } from "@/i18n/navigation";
import { withPageMessages } from "@/i18n/page-messages";
import { requireAccess } from "@/lib/access";
import { getDb, smNow } from "@/lib/sm/db";
import { SM_PROJEKTOWCY } from "@/lib/sm/dostep";
import { dzienMiesiacTekst, terminTekst } from "@/lib/sm/formaty";
import { biezaceOkno, miesiacKalendarzowy, miesiaceProjektu, nazwaMiesiaca, oknoDla, stanOknaDla } from "@/lib/sm/kalendarz";
import { rundaTestowa } from "@/lib/sm/okno-projektu";
import { mozeRundeTestowa } from "@/lib/sm/runda-testowa";
import { statusOddania } from "@/lib/sm/repo-oceny";
import { projekt as wczytajProjekt, pytania as wczytajPytania, skladProjektu } from "@/lib/sm/repo-projekty";
import { wynikiPelne } from "@/lib/sm/repo-wyniki";
import { jestUuid } from "@/lib/sm/walidacja";
import { domyslnyMiesiacPanelu, miesiacZParametru } from "@/lib/sm/wybor-miesiaca";
import { aktywniWMiesiacu } from "@/lib/sm/zasady";
import smStyles from "@/components/sm/sm.module.css";
import styles from "@/components/sm/panel.module.css";

type Props = {
  params: Promise<{ locale: string; projektId: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

// Identyfikatory projektów powstają w bazie - strona zawsze na żądanie.
export const dynamicParams = true;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sm" });
  // Bez nazwy projektu - metadane powstają przed sprawdzeniem roli.
  return { title: t("panel.metaTitle"), robots: { index: false, follow: false } };
}

/**
 * Projekt w panelu projektowca: wybór miesiąca (`?m=YYYY-MM`, tylko miesiące
 * projektu), a dla niego wyniki, status okna i podgląd macierzy; pod spodem
 * skład, pytania i dane projektu. Kolejność sprawdzeń: rola (inaczej powrót
 * do Strefy), poprawny identyfikator, istnienie projektu (inaczej 404).
 */
async function ProjektPage({ params, searchParams }: Props) {
  const { locale, projektId } = await params;
  setRequestLocale(locale);
  const access = await requireAccess(locale, SM_PROJEKTOWCY);
  if (!jestUuid(projektId)) notFound();
  const jezyk = locale === "en" ? "en" : "pl";

  const t = await getTranslations({ locale, namespace: "sm" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });
  const okruszki = [
    { label: tc("home"), href: "/" },
    { label: ts("metaTitle"), href: "/strefa-dzialacza" },
    { label: t("panel.heroTitle"), href: "/strefa-dzialacza/system-motywacyjny" },
  ];

  const db = await getDb();
  if (!db) {
    return (
      <>
        <PageHero title={t("panel.heroTitle")} breadcrumbs={okruszki} />
        <section className="section-padding">
          <p className={`${smStyles.empty} mx-auto max-w-[1200px]`}>{t("notConfigured")}</p>
        </section>
      </>
    );
  }

  const p = await wczytajProjekt(db, projektId);
  if (!p) notFound();

  const now = await smNow();
  const miesiace = miesiaceProjektu(p.startMiesiac, p.finalMiesiac);
  const biezace = biezaceOkno(now);
  // Runda testowa (runda-testowa.ts): jej miesiąc jest domyślny, a jej stan zastępuje kalendarz.
  const runda = await rundaTestowa(db, projektId);
  const miesiac =
    miesiacZParametru((await searchParams).m, miesiace) ?? domyslnyMiesiacPanelu(miesiace, runda?.miesiac ?? biezace.miesiac);
  if (!miesiac) notFound();

  const [okresy, pytania, status, wyniki] = await Promise.all([
    skladProjektu(db, projektId),
    wczytajPytania(db, projektId),
    statusOddania(db, projektId, miesiac),
    wynikiPelne(db, projektId, miesiac),
  ]);
  const aktywni = aktywniWMiesiacu(okresy, miesiac);
  const rundaMiesiaca = runda && runda.miesiac === miesiac ? runda : null;
  const mozeRunde = mozeRundeTestowa(access, now);
  const miesiacNowej = miesiacKalendarzowy(now);
  const nazwa = nazwaMiesiaca(miesiac, jezyk);

  // Blokada pytań - ta sama reguła co w zapiszPytanie: trwa okno ocen za
  // miesiąc, w którym projekt trwa.
  const blokada =
    runda && !runda.zamknieta
      ? t("pytania.zablokowaneTestowa")
      : biezace.otwarte && miesiace.includes(biezace.miesiac)
      ? t("pytania.zablokowane", {
          miesiac: nazwaMiesiaca(biezace.miesiac, jezyk),
          data: dzienMiesiacTekst(new Date(oknoDla(biezace.miesiac).zamkniecie.getTime() + 1), jezyk),
        })
      : null;

  const meta = [
    t(`skale.${p.skala}`),
    t("panel.okres", { od: nazwaMiesiaca(p.startMiesiac, jezyk), do: nazwaMiesiaca(p.finalMiesiac, jezyk) }),
    ...(p.startWPolowie ? [t("panel.startWPolowie")] : []),
  ].join(" · ");

  const sekcje = [
    { id: "wyniki", tytul: t("panel.wynikiHeading", { miesiac: nazwa }) },
    { id: "status", tytul: t("panel.statusHeading") },
    ...(mozeRunde ? [{ id: "runda", tytul: t("runda.heading") }] : []),
    { id: "macierz", tytul: t("panel.macierzHeading") },
    { id: "sklad", tytul: t("panel.skladHeading") },
    { id: "pytania", tytul: t("panel.pytaniaHeading") },
    { id: "dane", tytul: t("panel.daneHeading") },
  ];
  const tytul = (id: string) => sekcje.find((s) => s.id === id)?.tytul ?? "";

  return (
    <>
      <PageHero title={p.nazwa} lead={meta} breadcrumbs={[...okruszki, { label: p.nazwa }]} />
      <div className="section-padding">
        <div className={styles.page}>
          <div className={styles.bar}>
            <WyborMiesiaca
              miesiace={miesiace}
              wybrany={miesiac}
              sciezka={`/strefa-dzialacza/system-motywacyjny/${p.id}`}
              jezyk={jezyk}
              etykieta={t("panel.miesiacNav")}
              podpowiedz={t("panel.miesiacNavHint")}
            />
            <nav aria-labelledby="sm-spis">
              <p id="sm-spis" className={styles.barLabel}>
                {t("panel.spis")}
              </p>
              <ul className={styles.chips}>
                {sekcje.map((s) => (
                  <li key={s.id}>
                    <a href={`#${s.id}`} className={styles.chip}>
                      {s.tytul}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>

          <section id="wyniki" className={styles.section} aria-labelledby="wyniki-h">
            <h2 id="wyniki-h" className={styles.heading}>
              {tytul("wyniki")}
            </h2>
            <PanelWyniki
              projektId={p.id}
              miesiac={miesiac}
              wyniki={wyniki}
              stan={rundaMiesiaca ? (rundaMiesiaca.zamknieta ? "zamkniete" : "otwarte") : stanOknaDla(miesiac, now)}
              jezyk={jezyk}
              testowa={Boolean(rundaMiesiaca)}
            />
          </section>

          <section id="status" className={styles.section} aria-labelledby="status-h">
            <h2 id="status-h" className={styles.heading}>
              {tytul("status")}
            </h2>
            <StatusOkna
              status={status}
              miesiac={miesiac}
              now={now}
              jezyk={jezyk}
              akcjaPrzypomnienia={<PrzypomnijTeraz projektId={p.id} />}
              testowa={rundaMiesiaca ? { zamknieta: rundaMiesiaca.zamknieta !== null } : undefined}
            />
          </section>

          {mozeRunde && (
            <section id="runda" className={styles.section} aria-labelledby="runda-h">
              <h2 id="runda-h" className={styles.heading}>
                {tytul("runda")}
              </h2>
              <RundaTestowa
                projektId={p.id}
                runda={
                  runda
                    ? {
                        miesiac: nazwaMiesiaca(runda.miesiac, jezyk),
                        otwarta: terminTekst(runda.otwarta, jezyk),
                        zamknieta: runda.zamknieta !== null,
                        uruchomil: runda.uruchomil,
                      }
                    : null
                }
                miesiacNowej={nazwaMiesiaca(miesiacNowej, jezyk)}
                dostepna={miesiace.includes(miesiacNowej)}
              />
            </section>
          )}

          <section id="macierz" className={styles.section} aria-labelledby="macierz-h">
            <h2 id="macierz-h" className={styles.heading}>
              {tytul("macierz")}
            </h2>
            <p className={styles.lead}>{t("macierz.lead", { miesiac: nazwa })}</p>
            <PodgladMacierzy aktywni={aktywni} jezyk={jezyk} />
          </section>

          <section id="sklad" className={styles.section} aria-labelledby="sklad-h">
            <h2 id="sklad-h" className={styles.heading}>
              {tytul("sklad")}
            </h2>
            <p className={styles.lead}>{t("sklad.lead")}</p>
            <SkladProjektu projektId={p.id} okresy={okresy} miesiace={miesiace} jezyk={jezyk} />
          </section>

          <section id="pytania" className={styles.section} aria-labelledby="pytania-h">
            <h2 id="pytania-h" className={styles.heading}>
              {tytul("pytania")}
            </h2>
            <p className={styles.lead}>{t("pytania.lead")}</p>
            <PytaniaProjektu projektId={p.id} pytania={pytania} okresy={okresy} blokada={blokada} jezyk={jezyk} />
          </section>

          <section id="dane" className={styles.section} aria-labelledby="dane-h">
            <h2 id="dane-h" className={styles.heading}>
              {tytul("dane")}
            </h2>
            <div className={styles.formCard}>
              <ProjektForm projekt={p} labelledBy="dane-h" />
            </div>
            <div className={`${styles.formCard} mt-4`}>
              <p className="text-[0.875rem] text-ink-secondary">{t("usunProjekt.opis")}</p>
              <div className="mt-3">
                <UsunProjekt projektId={p.id} nazwa={p.nazwa} />
              </div>
            </div>
          </section>

          <Link href="/strefa-dzialacza/system-motywacyjny" className={smStyles.back}>
            <ArrowLeft size={16} weight="bold" aria-hidden="true" />
            {t("panel.powrot")}
          </Link>
        </div>
      </div>
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/system-motywacyjny/[projektId]", ProjektPage);
