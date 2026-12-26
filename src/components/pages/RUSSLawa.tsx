"use client";

import { useState, type CSSProperties } from "react";
import Image from "next/image";
import { useTranslations } from "next-intl";
import type { Osoba } from "@/lib/sklady";
import { InitialsAvatar } from "../InitialsAvatar";
import styles from "./RUSS.module.css";

const MANDATES = 15;
const QUORUM = Math.floor(MANDATES / 2) + 1;

/**
 * Dwa rzędy ławy: 7 + 8 = 15. Przy tak małej sali gęste dwa rzędy czytają się
 * jak sala obrad; trzy rzadkie rozsypywały się w przypadkowe kropki.
 * Promienie w jednostkach viewBox.
 */
const ROWS = [
  { seats: 7, radius: 118 },
  { seats: 8, radius: 172 },
];
const SEAT_R = 20;
const CX = 200;
const CY = 196;

interface Seat {
  x: number;
  y: number;
}

/**
 * Pozycje miejsc w półkolu, ponumerowane od lewej do prawej po kącie - tak
 * numeruje się miejsca na schematach parlamentarnych. Liczone deterministycznie,
 * więc serwer i przeglądarka renderują to samo.
 */
const SEATS: Seat[] = ROWS.flatMap(({ seats, radius }) =>
  Array.from({ length: seats }, (_, k) => {
    const angle = Math.PI - (k * Math.PI) / (seats - 1);
    return {
      angle,
      x: Math.round((CX + radius * Math.cos(angle)) * 10) / 10,
      y: Math.round((CY - radius * Math.sin(angle)) * 10) / 10,
    };
  }),
)
  .sort((a, b) => b.angle - a.angle || a.x - b.x)
  .map(({ x, y }) => ({ x, y }));

const pad2 = (n: number) => String(n).padStart(2, "0");

/** Ława i lista nazwisk - wskazanie nazwiska podświetla jego miejsce i odwrotnie. */
export function RUSSLawa({ members }: { members: Osoba[] }) {
  const t = useTranslations("russ");
  const filled = Math.min(members.length, MANDATES);
  const [hot, setHot] = useState<number | null>(null);

  return (
    <div className={styles.chamberGrid}>
      <figure className={styles.chamber}>
        <svg
          viewBox="0 0 400 222"
          className={styles.chamberSvg}
          role="img"
          aria-label={t("chamberAlt", { total: MANDATES, filled })}
          onMouseLeave={() => setHot(null)}
        >
          {SEATS.map((seat, i) => {
            const vacant = i >= filled;
            return (
              <g
                key={i}
                className={styles.seat}
                data-vacant={vacant ? "true" : undefined}
                data-hot={hot === i ? "true" : undefined}
                style={{ "--i": i } as CSSProperties}
                onMouseEnter={() => setHot(vacant ? null : i)}
              >
                <circle cx={seat.x} cy={seat.y} r={SEAT_R} />
                <text x={seat.x} y={seat.y} dy="0.35em" textAnchor="middle">
                  {i + 1}
                </text>
              </g>
            );
          })}
          <text x={CX} y={CY - 6} textAnchor="middle" className={styles.chamberCount}>
            {t("seatsFilled", { filled, total: MANDATES })}
          </text>
        </svg>
        <figcaption className={styles.chamberCaption}>
          <span className={styles.captionMain}>{t("seatsLabel")}</span>
          <span className={styles.captionQuorum}>{t("quorum", { quorum: QUORUM })}</span>
          <span className={styles.captionNote}>{t("quorumNote")}</span>
        </figcaption>
      </figure>

      <div>
        <ol className={styles.roster} onMouseLeave={() => setHot(null)}>
          {Array.from({ length: MANDATES }, (_, i) => {
            const name = members[i]?.name;
            const photo = members[i]?.photo;
            return (
              <li
                key={i}
                className={styles.member}
                data-hot={hot === i ? "true" : undefined}
                data-vacant={name ? undefined : "true"}
                onMouseEnter={() => setHot(name ? i : null)}
              >
                <span className={styles.memberNo}>
                  <span className="sr-only">{t("seat", { n: i + 1 })}: </span>
                  <span aria-hidden="true">{pad2(i + 1)}</span>
                </span>
                <span className={styles.memberPhoto} aria-hidden={name ? undefined : "true"}>
                  {name && photo ? (
                    <Image src={photo} alt={name} fill sizes="64px" className="object-cover" />
                  ) : name ? (
                    <InitialsAvatar name={name} size={64} />
                  ) : null}
                </span>
                <span className={styles.memberName}>{name ?? t("vacant")}</span>
              </li>
            );
          })}
        </ol>
        <p className={styles.footnote}>{t("footnote")}</p>
      </div>
    </div>
  );
}
