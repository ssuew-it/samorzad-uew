import type { CSSProperties, ReactNode } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import { Breadcrumbs, type Crumb } from "./Breadcrumbs";

export interface PageHeroPhoto {
  src: string;
  /** Opis kadru - co na nim widać, nie „zdjęcie”. */
  alt: string;
  /** `object-position` - gdzie w kadrze jest to, czego nie wolno uciąć. */
  position?: string;
}

interface PageHeroProps {
  title: string;
  lead?: string;
  breadcrumbs: Crumb[];
  /** Zdjęcie z życia Samorządu. Wypełnia prawą część nagłówka do krawędzi ekranu. */
  photo?: PageHeroPhoto;
  /** Własna grafika strony (obiekt bez tła), gdy strona ma swoją „duszę”. */
  visual?: ReactNode;
}

/**
 * Nagłówek podstrony.
 *
 * Do 10.2026 każda podstrona startowała tak samo: lawendowa mgła, kreska
 * z małym napisem wersalikami nad tytułem, tytuł średniej wielkości. Strony
 * były czyste, ale ciche i jednakowe. Teraz charakter niesie skala tytułu
 * i - tam, gdzie mamy prawdziwe zdjęcie - kadr z życia Samorządu. Okruszki
 * mówią, gdzie jesteś, więc etykieta nad tytułem nic już nie dodawała.
 */
export function PageHero({ title, lead, breadcrumbs, photo, visual }: PageHeroProps) {
  const t = useTranslations("ui.aria");

  const heading = (
    <>
      <div className="overflow-hidden pb-[0.1em]">
        <h1 className="wejscie max-w-[17ch] text-balance break-words font-display text-[clamp(2.25rem,7.4vw,5.5rem)] font-semibold leading-[1.02] tracking-[-0.03em] text-ink-primary [hyphens:auto]" style={{ "--op": "1", "--z": "translateY(108%)", "--czas": "700ms", "--od": "50ms" } as CSSProperties}>
          {title}
        </h1>
      </div>
      {lead && (
        <p className="wejscie mt-6 max-w-[38rem] text-pretty text-[1.125rem] leading-[1.6] text-ink-secondary md:mt-8 md:text-[1.3125rem] md:leading-[1.55]" style={{ "--z": "translateY(6px)", "--czas": "600ms", "--od": "280ms" } as CSSProperties}>
          {lead}
        </p>
      )}
    </>
  );

  const crumbs = (
    <div className="wejscie" style={{ "--czas": "400ms" } as CSSProperties}>
      <Breadcrumbs items={breadcrumbs} />
    </div>
  );

  if (photo) {
    return (
      <section
        aria-label={t("pageHeader")}
        className="relative border-b border-border-subtle bg-bg-base pt-[72px]"
      >
        <div className="lg:grid lg:min-h-[min(78svh,640px)] lg:grid-cols-[minmax(0,1fr)_minmax(0,600px)_minmax(0,600px)_minmax(0,1fr)]">
          <div className="flex flex-col px-6 pb-12 pt-10 md:pb-16 lg:col-start-2 lg:pb-20 lg:pr-12 lg:pt-12">
            {crumbs}
            <div className="mt-10 lg:mt-auto">{heading}</div>
          </div>

          {/* Kadr wychodzi do prawej krawędzi ekranu - rozbija siatkę
              treści, żeby zdjęcie było częścią nagłówka, a nie ilustracją
              wstawioną obok tekstu. */}
          <div className="wejscie-kadr relative aspect-[16/10] overflow-hidden bg-bg-elevated lg:col-span-2 lg:col-start-3 lg:aspect-auto">
            <div className="wejscie absolute inset-0" style={{ "--op": "1", "--z": "scale(1.08)", "--czas": "1600ms", "--od": "100ms" } as CSSProperties}>
              <Image
                src={photo.src}
                alt={photo.alt}
                fill
                priority
                sizes="(min-width: 1024px) 50vw, 100vw"
                className="object-cover"
                style={{ objectPosition: photo.position ?? "center" }}
              />
            </div>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label={t("pageHeader")}
      className="relative border-b border-border-subtle bg-bg-base"
    >
      <div className="mx-auto max-w-[1200px] px-6 pb-14 pt-[120px] md:pb-20 md:pt-[136px]">
        {crumbs}
        <div
          className={
            visual
              ? "mt-10 grid items-center gap-9 md:mt-14 md:grid-cols-[minmax(0,1fr)_minmax(280px,0.72fr)] md:gap-14"
              : "mt-10 md:mt-16"
          }
        >
          <div className="min-w-0">{heading}</div>
          {visual ? <div className="order-first min-w-0 md:order-none">{visual}</div> : null}
        </div>
      </div>
    </section>
  );
}
