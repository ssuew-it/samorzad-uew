import Image from "next/image";
import type { Icon } from "@phosphor-icons/react";
import { FacebookLogo, Globe, InstagramLogo, LinkedinLogo, TiktokLogo, XLogo } from "@phosphor-icons/react/ssr";
import { organizations, type OrgLinkKind, type Organization } from "@/lib/organizations";
import styles from "../Organizacje.module.css";

/** Wspólne dla dużych kart (serwer) i katalogu organizacji (przeglądarka). */

export type Filter = "all" | "organizacja" | "kolo" | "jg";
export const FILTERS: Filter[] = ["all", "organizacja", "kolo", "jg"];

export const LINK_ICONS: Record<OrgLinkKind, Icon> = {
  www: Globe,
  facebook: FacebookLogo,
  instagram: InstagramLogo,
  linkedin: LinkedinLogo,
  tiktok: TiktokLogo,
  x: XLogo,
};

/**
 * Monogram dla organizacji bez logo: najpierw skrót, którego organizacja sama
 * używa (NZS, ESN, WIGGOR, SF BCC), potem inicjały słów po „Koło Naukowe”.
 */
const monogram = (name: string) => {
  // Skrót wielkimi literami, także z jedną małą (LOGRiT) albo w cudzysłowie („MERITUM”).
  const caps = name
    .split(/\s+/)
    .map((w) => w.replace(/[„”"]/g, ""))
    .find((w) => w !== "UE" && w.length >= 2 && (w.match(/\p{Ll}/gu)?.length ?? 0) <= (w.length > 3 ? 1 : 0) && /^\p{Lu}/u.test(w));
  const paren = /\(([A-Z ]+)\)/.exec(name)?.[1].replace(/\s/g, "");
  const acronym = caps ?? paren;
  if (acronym) return acronym.length <= 4 ? acronym.toUpperCase() : acronym.slice(0, 2).toUpperCase();
  // Nazwa własna w cudzysłowie („Economicus”, „Finansista”) - jej pierwsza litera.
  const quoted = /„([^”]+)”/.exec(name)?.[1];
  if (quoted) return quoted[0].toUpperCase();
  return (
    name
      .replace(/^(Koło Naukowe|Naukowe Koło|Studenckie|Stowarzyszenie( Studenckie)?)\s+/i, "")
      .replace(/[„”"()]/g, "")
      .split(/\s+/)
      .filter((w) => /^\p{Lu}/u.test(w) && !["UE", "UEW", "Wrocław"].includes(w))
      .slice(0, 2)
      .map((w) => w[0])
      .join("") || name[0]
  );
};

/** Logo organizacji albo monogram - ta sama ramka w karcie i w katalogu. */
export function OrgMark({ o, size }: { o: Organization; size: "sm" | "lg" }) {
  return (
    <span className={`${styles.mark} ${size === "lg" ? styles.markLg : ""} ${o.logoDark ? styles.markDark : ""}`} aria-hidden="true">
      {o.logo ? (
        <Image src={o.logo} alt="" fill sizes={size === "lg" ? "96px" : "48px"} className={styles.markImg} />
      ) : (
        <span className={styles.markText}>{monogram(o.name)}</span>
      )}
    </span>
  );
}

export const matchesFilter = (o: Organization, f: Filter) =>
  f === "all" ? true : f === "jg" ? o.campus === "jelenia-gora" : o.kind === f;

/** Ile organizacji jest pod każdym filtrem. */
export const COUNTS = Object.fromEntries(FILTERS.map((f) => [f, organizations.filter((o) => matchesFilter(o, f)).length])) as Record<Filter, number>;
