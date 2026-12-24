import type { CSSProperties } from "react";
import Image from "next/image";


/**
 * Zdjęcie zespołu pod hero, w oprawie jak odbitka: jasny passe-partout,
 * cienka ramka i podpis mono. Kadr przycięty do samej grupy (bez schodów
 * i poręczy po bokach) i do bioder; szerokość ograniczona, bo źródło ma
 * 2400 px i na pełnej szerokości strony było rozmyte (uwagi z 3.11.2026).
 */
export function TeamPhotoBand({ src, alt, label, place, position = "50% 30%" }: { src: string; alt: string; label: string; place: string; position?: string }) {
  return (
    <div className="mx-auto max-w-[1200px] px-6 pt-10 md:pt-14">
      <figure className="wejscie mx-auto max-w-[980px] rounded-2xl border border-border-medium bg-bg-surface p-2 shadow-[0_1px_2px_rgba(11,19,34,0.04),0_12px_32px_-12px_rgba(11,19,34,0.18)] sm:p-3" style={{ "--z": "translateY(16px)", "--czas": "700ms", "--od": "150ms" } as CSSProperties}>
        <div className="relative aspect-[2/1] overflow-hidden rounded-xl bg-bg-elevated">
          <div className="wejscie absolute inset-0" style={{ "--op": "1", "--z": "scale(1.05)", "--czas": "1400ms", "--od": "150ms" } as CSSProperties}>
            <Image src={src} alt={alt} fill priority sizes="(min-width: 1048px) 960px, 100vw" className="object-cover" style={{ objectPosition: position }} />
          </div>
        </div>
        <figcaption className="flex flex-col gap-0.5 px-2 pb-1 pt-3 font-mono text-[0.75rem] uppercase tracking-[0.08em] sm:flex-row sm:items-center sm:justify-between sm:px-1">
          <span className="text-ink-primary">{label}</span>
          <span className="text-ink-tertiary">{place}</span>
        </figcaption>
      </figure>
    </div>
  );
}
