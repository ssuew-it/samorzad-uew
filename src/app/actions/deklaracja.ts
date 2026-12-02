"use server";

import { updateTag } from "next/cache";
import { getAccess } from "@/lib/access";
import { sprawdzKontakt, type BladKontaktu } from "@/lib/deklaracja-kontakt";
import { KONTAKT_KEY, KONTAKT_TAG } from "@/lib/deklaracja-kontakt-store";
import { canWriteRoles, writeConfigItem } from "@/lib/roles-store";

export type KontaktActionResult = { ok: true } | { ok: false; error: "forbidden" | "notConfigured" | "write" | BladKontaktu };

/**
 * Zapisuje osobę kontaktową Deklaracji dostępności. Superadmina sprawdzamy
 * tutaj, nie tylko na stronie: akcję serwera da się wywołać zwykłym POST-em.
 * Po zapisie odświeżamy cache strony Deklaracji - zmianę widać od razu.
 */
export async function saveKontaktDostepnosci(input: unknown): Promise<KontaktActionResult> {
  const access = await getAccess();
  if (!access?.isSuperadmin) return { ok: false, error: "forbidden" };
  if (!canWriteRoles()) return { ok: false, error: "notConfigured" };

  const checked = sprawdzKontakt(input);
  if (!checked.ok) return { ok: false, error: checked.pole };

  try {
    await writeConfigItem(KONTAKT_KEY, checked.kontakt, "deklaracja");
  } catch {
    return { ok: false, error: "write" };
  }
  updateTag(KONTAKT_TAG);
  return { ok: true };
}
