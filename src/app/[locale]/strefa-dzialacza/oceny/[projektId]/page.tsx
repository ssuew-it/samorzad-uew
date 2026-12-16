import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { ArrowLeft, ChartBar, ShieldCheck } from "@phosphor-icons/react/dist/ssr";
import { PageHero } from "@/components/PageHero";
import { FormularzOcen, type EtykietyFormularza } from "@/components/sm/FormularzOcen";
import { Link } from "@/i18n/navigation";
import { withPageMessages } from "@/i18n/page-messages";
import { requireAccess } from "@/lib/access";
import { getDb, smNow } from "@/lib/sm/db";
import { terminTekst } from "@/lib/sm/formaty";
import { nazwaMiesiaca } from "@/lib/sm/kalendarz";
import { formularzDla } from "@/lib/sm/repo-oceny";
import { MIN_UZASADNIENIA, widziWyniki } from "@/lib/sm/zasady";
import { jestUuid } from "@/lib/sm/walidacja";
import styles from "@/components/sm/sm.module.css";

type Props = { params: Promise<{ locale: string; projektId: string }> };

// Layout [locale] ma dynamicParams = false (tylko pl/en). Identyfikatorów
// projektów nie da się wyliczyć przy budowaniu - strona powstaje na żądanie.
export const dynamicParams = true;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "sm" });
  // Bez nazwy projektu i bez adresu z identyfikatorem w metadanych - te
  // powstają przed sprawdzeniem, czy ktoś w ogóle ocenia w tym projekcie.
  return {
    title: t("form.metaTitle"),
    robots: { index: false, follow: false },
  };
}

/**
 * Formularz miesięcznej oceny w jednym projekcie. Kolejność sprawdzeń:
 * sesja (inaczej powrót do Strefy), poprawny identyfikator, a potem
 * `formularzDla` - null, gdy osoba w tym miesiącu nie ocenia w projekcie,
 * czyli 404 bez zdradzania, czy projekt istnieje.
 */
async function FormularzPage({ params }: Props) {
  const { locale, projektId } = await params;
  setRequestLocale(locale);
  const access = await requireAccess(locale);
  if (!jestUuid(projektId)) notFound();
  const jezyk = locale === "en" ? "en" : "pl";

  const t = await getTranslations({ locale, namespace: "sm" });
  const tc = await getTranslations({ locale, namespace: "common" });
  const ts = await getTranslations({ locale, namespace: "strefaDzialacza" });
  const okruszki = [
    { label: tc("home"), href: "/" },
    { label: ts("metaTitle"), href: "/strefa-dzialacza" },
    { label: t("metaTitle"), href: "/strefa-dzialacza/oceny" },
  ];

  const db = await getDb();
  if (!db) {
    return (
      <>
        <PageHero title={t("form.metaTitle")} breadcrumbs={[...okruszki, { label: t("form.metaTitle") }]} />
        <section className="section-padding">
          <p className={`${styles.empty} mx-auto max-w-[1200px]`}>{t("notConfigured")}</p>
        </section>
      </>
    );
  }

  const f = await formularzDla(db, projektId, access.session.email, await smNow());
  if (!f) notFound();

  const miesiac = nazwaMiesiaca(f.miesiac, jezyk);
  // Runda testowa nie ma daty zamknięcia - trwa, aż projektowiec ją zamknie.
  const termin = f.zamkniecie ? terminTekst(f.zamkniecie, jezyk) : t("test.termin");

  const etykiety: EtykietyFormularza = {
    uzasadnienie: t("form.uzasadnienie"),
    brakOceny: t("form.brakOceny"),
    brakUzasadnienia: t("form.brakUzasadnienia", { min: MIN_UZASADNIENIA }),
    licznikUzasadnienia: t.raw("form.licznikUzasadnienia") as string,
    brakOcenSuma: t("form.brakOcenSuma"),
    wyroznienie: t("form.wyroznienie"),
    wyroznienieHint: t("form.wyroznienieHint"),
    wyroznienieUzasadnienie: t("form.wyroznienieUzasadnienie"),
    brakUzasadnieniaWyroznienia: t("form.brakUzasadnieniaWyroznienia", { min: MIN_UZASADNIENIA }),
    przedWyslaniem: t("form.przedWyslaniem"),
    bezWyroznienia: t("form.bezWyroznienia"),
    pytaniaKoncowe: t("form.pytaniaKoncowe"),
    pytaniaKoncoweHint: t("form.pytaniaKoncoweHint"),
    komentarz: t("form.komentarz"),
    wyslij: t("form.wyslij"),
    wysylam: t("form.wysylam"),
    oddane: t("form.oddane"),
    zamkniete: f.testowa
      ? t(f.zapisane ? "test.zamknietaOddane" : "test.zamknietaNieoddane")
      : f.zapisane
        ? t("form.zamknieteOddane", { termin })
        : t("form.zamknieteNieoddane", { termin }),
    bledy: {
      zamkniete: t("form.bledy.zamkniete"),
      nie_oceniasz: t("form.bledy.nie_oceniasz"),
      zla_lista: t("form.bledy.zla_lista"),
      zla_ocena: t("form.bledy.zla_ocena"),
      brak_uzasadnienia: t("form.bledy.brak_uzasadnienia", { min: MIN_UZASADNIENIA }),
      brak_uzasadnienia_wyroznienia: t("form.bledy.brak_uzasadnienia_wyroznienia", { min: MIN_UZASADNIENIA }),
      juz_oddane: t("form.bledy.juz_oddane"),
      unauthorized: t("form.bledy.unauthorized"),
      not_configured: t("form.bledy.not_configured"),
      error: t("form.bledy.error"),
    },
  };

  return (
    <>
      <PageHero
        title={f.projekt.nazwa}
        lead={f.testowa ? t("test.lead", { miesiac }) : t("form.lead", { miesiac, termin })}
        breadcrumbs={[...okruszki, { label: f.projekt.nazwa }]}
      />
      <section className="section-padding">
        <div className={styles.layout}>
          {/* Do przeglądarki idzie tylko imię, nazwisko i funkcja ocenianych -
              bez adresów e-mail i pionów (patrz „Kto co widzi” w specyfikacji). */}
          <FormularzOcen
            projektId={f.projekt.id}
            oceniani={f.oceniani.map((o) => ({ id: o.id, imieNazwisko: o.imieNazwisko, funkcja: t(`funkcje.${o.funkcja}`) }))}
            pytaniaOsob={f.pytaniaOsob.map(({ id, czlonekId, tresc, typ }) => ({ id, czlonekId, tresc, typ }))}
            pytaniaKoncowe={f.pytaniaKoncowe.map(({ id, czlonekId, tresc, typ }) => ({ id, czlonekId, tresc, typ }))}
            zapisane={f.zapisane}
            otwarte={f.otwarte}
            etykiety={etykiety}
          />
          <aside className={styles.aside}>
            {f.testowa && (
              <p className={styles.note}>
                <span className={styles.badge}>{t("test.plakietka")}</span>
                {t("test.notka")}
              </p>
            )}
            <dl className={styles.facts}>
              <div>
                <dt>{t("form.faktyMiesiac")}</dt>
                <dd>{miesiac}</dd>
              </div>
              <div>
                <dt>{t("form.faktyTermin")}</dt>
                <dd>{termin}</dd>
              </div>
              <div>
                <dt>{t("form.faktyOsoby")}</dt>
                <dd>{t("form.osoby", { n: f.oceniani.length })}</dd>
              </div>
            </dl>
            <p className={styles.note}>
              <ShieldCheck size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
              {t("privacy")}
            </p>
            {widziWyniki(f.ja.funkcja) && (
              <Link href={`/strefa-dzialacza/oceny/${f.projekt.id}/wyniki`} className={styles.back}>
                <ChartBar size={16} weight="bold" aria-hidden="true" />
                {t("kg.link")}
              </Link>
            )}
            <Link href="/strefa-dzialacza/oceny" className={styles.back}>
              <ArrowLeft size={16} weight="bold" aria-hidden="true" />
              {t("form.powrot")}
            </Link>
          </aside>
        </div>
      </section>
    </>
  );
}

export default withPageMessages("/strefa-dzialacza/oceny/[projektId]", FormularzPage);
