import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { KONTAKT_DOMYSLNY } from "@/lib/deklaracja-kontakt";

// Bez Next i bez magazynu: dostęp, zapis i odświeżenie cache są mockowane,
// więc test sprawdza kolejność decyzji (uprawnienia -> konfiguracja ->
// walidacja -> zapis -> odświeżenie strony).
vi.mock("server-only", () => ({}));

const getAccess = vi.fn();
vi.mock("@/lib/access", () => ({ getAccess: () => getAccess() }));

const canWriteRoles = vi.fn();
const writeConfigItem = vi.fn();
vi.mock("@/lib/roles-store", () => ({
  canWriteRoles: () => canWriteRoles(),
  writeConfigItem: (...args: unknown[]) => writeConfigItem(...args),
  rolesConnectionString: () => "https://global-config.vercel.com/ecfg_test?token=t",
}));

const updateTag = vi.fn();
vi.mock("next/cache", () => ({ updateTag: (t: string) => updateTag(t), unstable_cache: (fn: unknown) => fn }));

const { saveKontaktDostepnosci } = await import("./deklaracja");

const dane = { name: "Jan Kowalski", role: { pl: "Przewodniczący Samorządu", en: "" }, email: "Jan.Kowalski@samorzad.ue.wroc.pl ", phone: "+48 600 100 200" };

beforeEach(() => {
  canWriteRoles.mockReturnValue(true);
  writeConfigItem.mockResolvedValue(undefined);
});
afterEach(() => vi.resetAllMocks());

describe("akcja kontaktu Deklaracji dostępności", () => {
  it("bez superadmina: forbidden i brak zapisu", async () => {
    getAccess.mockResolvedValue({ isSuperadmin: false, roles: [] });
    expect(await saveKontaktDostepnosci(dane)).toEqual({ ok: false, error: "forbidden" });
    expect(writeConfigItem).not.toHaveBeenCalled();
  });

  it("zły telefon: błąd pola, bez zapisu", async () => {
    getAccess.mockResolvedValue({ isSuperadmin: true, roles: [] });
    expect(await saveKontaktDostepnosci({ ...dane, phone: "zadzwoń" })).toEqual({ ok: false, error: "phone" });
    expect(writeConfigItem).not.toHaveBeenCalled();
  });

  it("zapisuje uporządkowane dane i odświeża stronę Deklaracji", async () => {
    getAccess.mockResolvedValue({ isSuperadmin: true, roles: [] });
    expect(await saveKontaktDostepnosci(dane)).toEqual({ ok: true });
    expect(writeConfigItem).toHaveBeenCalledWith("deklaracja-kontakt", { ...dane, email: "jan.kowalski@samorzad.ue.wroc.pl" }, "deklaracja");
    expect(updateTag).toHaveBeenCalledWith("deklaracja-kontakt");
  });

  it("nieudany zapis: błąd i strona bez odświeżenia", async () => {
    getAccess.mockResolvedValue({ isSuperadmin: true, roles: [] });
    writeConfigItem.mockRejectedValue(new Error("HTTP 403"));
    expect(await saveKontaktDostepnosci(dane)).toEqual({ ok: false, error: "write" });
    expect(updateTag).not.toHaveBeenCalled();
  });

  it("kontakt domyślny przechodzi własną walidację", async () => {
    const { sprawdzKontakt } = await import("@/lib/deklaracja-kontakt");
    expect(sprawdzKontakt(KONTAKT_DOMYSLNY)).toEqual({ ok: true, kontakt: KONTAKT_DOMYSLNY });
  });
});
