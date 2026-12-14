// Dostęp do systemu motywacyjnego: kto jest „projektowcem” (panel projektów -
// rola `projekty` albo superadmin, patrz `canSee`) i kto jest KG (koordynatorem
// głównym) danego projektu w danym miesiącu (widzi wyniki swojego projektu bez
// własnego wiersza - patrz `wynikiDlaKoordynatora` w repo-wyniki.ts). Serwerowe wyłącznie -
// patrz uwaga w db.ts.
import "server-only";
import type { Access } from "../access";
import { canSee, type RoleId } from "../roles-core";
import type { Db } from "./db";
import { skladProjektu } from "./repo-projekty";
import { aktywniWMiesiacu, widziWyniki, type Miesiac } from "./zasady";

/** Role widzące panel projektowca (prócz superadmina, który przechodzi przez `canSee` bez roli). */
export const SM_PROJEKTOWCY: RoleId[] = ["projekty"];

/** Czy dany dostęp widzi panel projektowca systemu motywacyjnego. */
export function jestProjektowcem(access: Pick<Access, "isSuperadmin" | "roles">): boolean {
  return canSee(SM_PROJEKTOWCY, access);
}

/**
 * Czy `email` jest koordynatorem (KG albo Wicekoordynator - `widziWyniki`)
 * AKTYWNYM w projekcie `projektId` w miesiącu `m` - dopasowanie e-maila bez
 * względu na wielkość liter.
 *
 * UWAGA dla wywołujących: `wynikiDlaKoordynatora` (repo-wyniki.ts) zwraca `null` zarówno
 * gdy miesiąc nie został jeszcze policzony, JAK I gdy podany e-mail nie jest
 * aktywnym KG tego projektu - te dwa przypadki nie są rozróżnialne po samym
 * wyniku `wynikiDlaKoordynatora`. Dlatego autoryzację (czy to naprawdę ten KG) trzeba
 * sprawdzić TUTAJ, przed wywołaniem `wynikiDlaKoordynatora`, a nie wnioskować z jego `null`.
 */
export async function czyKoordynatorProjektu(db: Db, projektId: string, email: string, m: Miesiac): Promise<boolean> {
  const okresy = await skladProjektu(db, projektId);
  const aktywni = aktywniWMiesiacu(okresy, m);
  const szukany = email.trim().toLowerCase();
  return aktywni.some((c) => widziWyniki(c.funkcja) && c.email.toLowerCase() === szukany);
}
