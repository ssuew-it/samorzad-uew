import { describe, expect, it } from "vitest";
import { nadchodzace, naGlowna, zakresDat, type Wydarzenie } from "./wydarzenia";

const w = (name: string, date: string, tag = "", end?: string): Wydarzenie => ({ name, date, tag, ...(end ? { end } : {}) });

describe("wydarzenia", () => {
  const lista = [w("Juwenalia", "2027-05-07", "Samorząd", "2027-05-08"), w("SkiBIT", "2027-02-21", "BIT"), w("Mosty", "2027-02-03", "Samorząd", "2027-02-06")];

  it("kilkudniowe wydarzenie zostaje do końca ostatniego dnia", () => {
    expect(nadchodzace(lista, "2027-02-06").map((e) => e.name)).toEqual(["Mosty", "SkiBIT", "Juwenalia"]);
    expect(nadchodzace(lista, "2027-02-07").map((e) => e.name)).toEqual(["SkiBIT", "Juwenalia"]);
  });

  it("na główną idzie wydarzenie Samorządu, a bez niego najbliższe", () => {
    expect(naGlowna(lista, "2027-02-07")).toMatchObject({ event: { name: "Juwenalia" }, days: 89 });
    expect(naGlowna(lista, "2027-02-05")).toMatchObject({ event: { name: "Mosty" }, days: 0 });
    expect(naGlowna([lista[1]], "2027-02-20")).toMatchObject({ event: { name: "SkiBIT" }, days: 1 });
    expect(naGlowna(lista, "2028-01-01")).toBeNull();
  });

  it("zapisuje zakres dat krótkim myślnikiem", () => {
    expect(zakresDat(w("a", "2027-04-09"), "pl")).toBe("9 kwietnia 2027");
    expect(zakresDat(lista[2], "pl")).toBe("3-6 lutego 2027");
    expect(zakresDat(w("a", "2027-08-30", "", "2027-09-05"), "pl")).toBe("30 sierpnia - 5 września 2027");
  });
});
