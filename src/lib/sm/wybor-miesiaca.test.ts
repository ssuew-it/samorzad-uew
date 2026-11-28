import { describe, expect, it } from "vitest";
import { domyslnyMiesiacKg, domyslnyMiesiacPanelu, miesiacZParametru } from "./wybor-miesiaca";

const PROJEKT = ["2026-10", "2026-11", "2026-12"];

describe("miesiacZParametru", () => {
  it("przyjmuje tylko miesiąc projektu w formacie YYYY-MM", () => {
    expect(miesiacZParametru("2026-11", PROJEKT)).toBe("2026-11");
    expect(miesiacZParametru("2027-01", PROJEKT)).toBeNull();
    expect(miesiacZParametru("2026-13", PROJEKT)).toBeNull();
    expect(miesiacZParametru("2026-1", PROJEKT)).toBeNull();
    expect(miesiacZParametru(["2026-11"], PROJEKT)).toBeNull();
    expect(miesiacZParametru(undefined, PROJEKT)).toBeNull();
  });
});

describe("domyslnyMiesiacPanelu", () => {
  it("bieżące okno, jeśli projekt wtedy trwa, inaczej ostatni miesiąc projektu", () => {
    expect(domyslnyMiesiacPanelu(PROJEKT, "2026-11")).toBe("2026-11");
    expect(domyslnyMiesiacPanelu(PROJEKT, "2027-02")).toBe("2026-12");
    expect(domyslnyMiesiacPanelu(PROJEKT, "2026-08")).toBe("2026-12");
    expect(domyslnyMiesiacPanelu([], "2026-08")).toBeNull();
  });
});

describe("domyslnyMiesiacKg", () => {
  it("najnowszy policzony miesiąc nie późniejszy niż bieżące okno", () => {
    expect(domyslnyMiesiacKg(PROJEKT, ["2026-10", "2026-11"], "2026-12")).toBe("2026-11");
    expect(domyslnyMiesiacKg(PROJEKT, ["2026-12", "2026-10"], "2026-11")).toBe("2026-10");
  });

  it("bez policzonych miesięcy (albo spoza projektu) - jak panel", () => {
    expect(domyslnyMiesiacKg(PROJEKT, [], "2026-11")).toBe("2026-11");
    expect(domyslnyMiesiacKg(PROJEKT, ["2027-01"], "2027-02")).toBe("2026-12");
  });
});
