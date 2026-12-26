import type { Icon } from "@phosphor-icons/react";
import { ArrowsClockwise, ArrowsLeftRight, FirstAidKit, Scales, SlidersHorizontal, Stack, SunHorizon } from "@phosphor-icons/react/ssr";
import type { RightKey } from "@/lib/prawa-studenta";

/** Wspólne dla opisów praw (serwer) i wyboru sytuacji (przeglądarka). */

/** Kotwica prawa - ta sama dla paska nawigacji i przycisku „Przejdź do opisu”. */
export const articleId = (key: RightKey) => `prawo-${key}`;

/**
 * Ikona zamiast numeru „§”: wymyślone paragrafy udawały przepisy, a prawdziwe
 * numery z Regulaminu studiów wyglądały dziwnie (decyzja Samorządu, 1.11.2026).
 */
export const RIGHT_ICONS: Record<RightKey, Icon> = {
  repeat: ArrowsClockwise,
  ios: SlidersHorizontal,
  absence: FirstAidKit,
  change: ArrowsLeftRight,
  ects: Stack,
  commission: Scales,
  mode: SunHorizon,
};
