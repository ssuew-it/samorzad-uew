import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, ShieldCheck } from "@phosphor-icons/react/ssr";
import { PageHero } from "@/components/PageHero";
import { StatusOkna } from "@/components/sm/StatusOkna";
import { WyborMiesiaca } from "@/components/sm/WyborMiesiaca";
import { WynikiMiesiaca } from "@/components/sm/WynikiMiesiaca";
import { Link } from "@/i18n/navigation";
import { withPageMessages } from "@/i18n/page-messages";
import { requireAccess } from "@/lib/access";
import { getDb, smNow } from "@/lib/sm/db";
import { czyKoordynatorProjektu } from "@/lib/sm/dostep";
import { miesiaceProjektu, nazwaMiesiaca, ostatniZamknietyMiesiac } from "@/lib/sm/kalendarz";
import { rundaTestowa, wynikiDostepneProjektu } from "@/lib/sm/okno-projektu";
import { statusOddania } from "@/lib/sm/repo-oceny";
import { projekt as wczytajProjekt } from "@/lib/sm/repo-projekty";
import { miesiaceZWynikami, wynikiDlaKoordynatora } from "@/lib/sm/repo-wyniki";
import { jestUuid } from "@/lib/sm/walidacja";
import { domyslnyMiesiacKg, miesiacZParametru } from "@/lib/sm/wybor-miesiaca";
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
  // Bez nazwy projektu - metadane powstają przed sprawdzeniem, czy to KG.
  return { title: t("kg.metaTitle"), robots: { index: false, follow: false } };
}

/**
 * Wyniki projektu dla jego Koordynatora (KG): bez własnego wiersza i bez
 * nazwisk oceniających (`wynikiDlaKoordynatora`). Kolejność sprawdzeń: sesja, poprawny
 * identyfikator, miesiąc (`?m=`, tylko miesiące projektu), a potem NAJPIERW
 * `czyKoordynatorProjektu` - każdy, kto nie jest KG w tym miesiącu, dostaje 404 bez
 * zdradzania, czy projekt i wyniki istnieją. Dopiero KG może zobaczyć
 * komunikat „nie są jeszcze policzone” (`wynikiDlaKoordynatora` === null) - także dla
 * miesiąca, którego okno jeszcze się nie zamknęło (wyniki pokazujemy dopiero
 * po zamknięciu). Status oddania (kto oddał, bez ocen) KG widzi zawsze.
 */
async function WynikiKgPage({ params, searchParams }: Props) {
  const { locale, projektId } = await params;
  setRequestLocale(locale);
  const access = await requireAccess(locale);
  if (!jestUuid(projektId)) notFound();
  const jezyk = locale === "en" ? "en" : "pl";

  const t = await getTranslations({ locale, namespace: "sm" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });

  const db = await getDb();
  if (!db) notFound();

  const p = await wczytajProjekt(db, projektId);
  if (!p) notFound();

  const now = await smNow();
  // Zamknięta runda testowa (runda-testowa.ts) liczy się jak zamknięte okno jej miesiąca.
  const runda = await rundaTestowa(db, projektId);
  const rundaZamknieta = runda?.zamknieta ? runda.miesiac : null;
  const ostatniZamkniety =
    rundaZamknieta && rundaZamknieta > ostatniZamknietyMiesiac(now) ? rundaZamknieta : ostatniZamknietyMiesiac(now);
  const miesiace = miesiaceProjektu(p.startMiesiac, p.finalMiesiac);
  const miesiac =
    miesiacZParametru((await searchParams).m, miesiace) ??
    domyslnyMiesiacKg(miesiace, await miesiaceZWynikami(db, projektId), ostatniZamkniety);
  if (!miesiac) notFound();

  const email = access.session.email;
  if (!(await czyKoordynatorProjektu(db, projektId, email, miesiac))) notFound();

  const [wyniki, status] = await Promise.all([
    (await wynikiDostepneProjektu(db, projektId, miesiac, now)) ? wynikiDlaKoordynatora(db, projektId, miesiac, email) : null,
    statusOddania(db, projektId, miesiac),
  ]);
  const nazwa = nazwaMiesiaca(miesiac, jezyk);
  // Do wyboru miesiące z zamkniętym oknem (i wybrany, gdyby przyszedł z ?m=).
  const doWyboru = miesiace.filter((m) => m <= ostatniZamkniety || m === miesiac);

  return (
    <>
      <PageHero
        title={p.nazwa}
        lead={runda && runda.miesiac === miesiac ? `${t("test.plakietka")} · ${t("kg.lead", { miesiac: nazwa })}` : t("kg.lead", { miesiac: nazwa })}
        breadcrumbs={[
          { label: tc("home"), href: "/" },
          { label: ts("metaTitle"), href: "/strefa-dzialacza" },
          { label: t("metaTitle"), href: "/strefa-dzialacza/oceny" },
          { label: t("kg.metaTitle") },
        ]}
      />
      <div className="section-padding">
        <div className={styles.page}>
          <div className={styles.bar}>
            <WyborMiesiaca
              miesiace={doWyboru}
              wybrany={miesiac}
              sciezka={`/strefa-dzialacza/oceny/${p.id}/wyniki`}
              jezyk={jezyk}
              etykieta={t("panel.miesiacNav")}
            />
            <p className={smStyles.note}>
              <ShieldCheck size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
              {t("kg.prywatnosc")}
            </p>
          </div>

          <section className={styles.section} aria-labelledby="kg-wyniki-h">
            <h2 id="kg-wyniki-h" className={styles.heading}>
              {t("panel.wynikiHeading", { miesiac: nazwa })}
            </h2>
            {wyniki ? (
              <WynikiMiesiaca wyniki={wyniki} jezyk={jezyk} pelny={false} />
            ) : (
              <p className={smStyles.empty}>{t("kg.niePoliczone")}</p>
            )}
          </section>

          <section className={styles.section} aria-labelledby="kg-status-h">
            <h2 id="kg-status-h" className={styles.heading}>
              {t("panel.statusHeading")}
            </h2>
            <StatusOkna status={status} miesiac={miesiac} now={now} jezyk={jezyk} />
          </section>

          <Link href="/strefa-dzialacza/oceny" className={smStyles.back}>
            <ArrowLeft size={16} weight="bold" aria-hidden="true" />
            {t("kg.powrot")}
          </Link>
        </div>
      </div>
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/oceny/[projektId]/wyniki", WynikiKgPage);
