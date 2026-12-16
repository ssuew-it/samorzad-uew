import { describe, expect, it } from "vitest";
import { jestUuid, parsujZgloszenie } from "./walidacja";

const UUID1 = "11111111-1111-1111-1111-111111111111";
const UUID2 = "22222222-2222-2222-2222-222222222222";

function zgloszenie(nadpisania: Record<string, unknown> = {}) {
  return {
    oceny: [{ ocenianyId: UUID1, ocena: 8, uzasadnienie: "dobra robota" }],
    wyroznienieId: null,
    komentarz: "",
    odpowiedzi: [{ pytanieId: UUID2, ocenianyId: null, odpowiedz: "7" }],
    ...nadpisania,
  };
}

describe("parsujZgloszenie", () => {
  it("poprawne zgłoszenie przechodzi bez zmian", () => {
    const wynik = parsujZgloszenie(zgloszenie());
    // Pole z 15.12.2026 - stary klient go nie wysyła, parser uzupełnia pustym.
    expect(wynik).toEqual({ ...zgloszenie(), wyroznienieUzasadnienie: "" });
  });

  it("wyroznienieId jako uuid też przechodzi", () => {
    const wynik = parsujZgloszenie(zgloszenie({ wyroznienieId: UUID1 }));
    expect(wynik?.wyroznienieId).toBe(UUID1);
  });

  it("odpowiedz z ocenianyId jako uuid przechodzi", () => {
    const wynik = parsujZgloszenie(
      zgloszenie({ odpowiedzi: [{ pytanieId: UUID2, ocenianyId: UUID1, odpowiedz: "x" }] }),
    );
    expect(wynik?.odpowiedzi[0]?.ocenianyId).toBe(UUID1);
  });

  it("null, undefined, liczba, tekst, tablica jako wejście -> null", () => {
    expect(parsujZgloszenie(null)).toBeNull();
    expect(parsujZgloszenie(undefined)).toBeNull();
    expect(parsujZgloszenie(42)).toBeNull();
    expect(parsujZgloszenie("zgloszenie")).toBeNull();
    expect(parsujZgloszenie([])).toBeNull();
  });

  it("brak pola oceny -> null", () => {
    const z = zgloszenie() as Record<string, unknown>;
    delete z.oceny;
    expect(parsujZgloszenie(z)).toBeNull();
  });

  it("oceny nie jest tablicą -> null", () => {
    expect(parsujZgloszenie(zgloszenie({ oceny: "nie tablica" }))).toBeNull();
  });

  it("ocenianyId nie jest poprawnym uuid -> null", () => {
    expect(
      parsujZgloszenie(zgloszenie({ oceny: [{ ocenianyId: "nie-uuid", ocena: 8, uzasadnienie: "" }] })),
    ).toBeNull();
  });

  it("ocena jako tekst -> null (typ, nie zakres - to sprawdza repo)", () => {
    expect(
      parsujZgloszenie(zgloszenie({ oceny: [{ ocenianyId: UUID1, ocena: "8", uzasadnienie: "" }] })),
    ).toBeNull();
  });

  it("ocena jako NaN/Infinity -> null", () => {
    expect(
      parsujZgloszenie(zgloszenie({ oceny: [{ ocenianyId: UUID1, ocena: NaN, uzasadnienie: "" }] })),
    ).toBeNull();
    expect(
      parsujZgloszenie(zgloszenie({ oceny: [{ ocenianyId: UUID1, ocena: Infinity, uzasadnienie: "" }] })),
    ).toBeNull();
  });

  it("uzasadnienie nie jest tekstem -> null", () => {
    expect(
      parsujZgloszenie(zgloszenie({ oceny: [{ ocenianyId: UUID1, ocena: 8, uzasadnienie: 5 }] })),
    ).toBeNull();
  });

  it("wyroznienieId jako liczba albo zły uuid -> null", () => {
    expect(parsujZgloszenie(zgloszenie({ wyroznienieId: 5 }))).toBeNull();
    expect(parsujZgloszenie(zgloszenie({ wyroznienieId: "zly" }))).toBeNull();
  });

  it("komentarz nie jest tekstem -> null", () => {
    expect(parsujZgloszenie(zgloszenie({ komentarz: null }))).toBeNull();
  });

  it("odpowiedzi nie jest tablicą -> null", () => {
    expect(parsujZgloszenie(zgloszenie({ odpowiedzi: {} }))).toBeNull();
  });

  it("odpowiedz z brakującym pytanieId -> null", () => {
    expect(
      parsujZgloszenie(zgloszenie({ odpowiedzi: [{ ocenianyId: null, odpowiedz: "x" }] })),
    ).toBeNull();
  });

  it("odpowiedz z ocenianyId innym niż uuid/null -> null", () => {
    expect(
      parsujZgloszenie(zgloszenie({ odpowiedzi: [{ pytanieId: UUID2, ocenianyId: 5, odpowiedz: "x" }] })),
    ).toBeNull();
  });

  it("odpowiedz z nietekstowym polem odpowiedz -> null", () => {
    expect(
      parsujZgloszenie(zgloszenie({ odpowiedzi: [{ pytanieId: UUID2, ocenianyId: null, odpowiedz: 7 }] })),
    ).toBeNull();
  });

  it("lista ocen dłuższa niż 200 -> null", () => {
    const oceny = Array.from({ length: 201 }, () => ({ ocenianyId: UUID1, ocena: 8, uzasadnienie: "" }));
    expect(parsujZgloszenie(zgloszenie({ oceny }))).toBeNull();
  });

  it("lista odpowiedzi dłuższa niż 200 -> null", () => {
    const odpowiedzi = Array.from({ length: 201 }, () => ({ pytanieId: UUID2, ocenianyId: null, odpowiedz: "x" }));
    expect(parsujZgloszenie(zgloszenie({ odpowiedzi }))).toBeNull();
  });

  it("jeden zły element w środku listy -> null (cała lista odrzucona)", () => {
    expect(
      parsujZgloszenie(
        zgloszenie({
          oceny: [
            { ocenianyId: UUID1, ocena: 8, uzasadnienie: "" },
            { ocenianyId: "zly", ocena: 8, uzasadnienie: "" },
          ],
        }),
      ),
    ).toBeNull();
  });
});

describe("jestUuid", () => {
  it("poprawny uuid -> true, niezależnie od wielkości liter", () => {
    expect(jestUuid(UUID1)).toBe(true);
    expect(jestUuid(UUID1.toUpperCase())).toBe(true);
  });

  it("niepoprawny format, liczba, null -> false", () => {
    expect(jestUuid("nie-uuid")).toBe(false);
    expect(jestUuid(42)).toBe(false);
    expect(jestUuid(null)).toBe(false);
    expect(jestUuid(undefined)).toBe(false);
  });
});
