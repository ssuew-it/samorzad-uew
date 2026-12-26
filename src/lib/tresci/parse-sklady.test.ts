import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SKLADY_Z_KODU, osobaOd, zlozSklady } from "../sklady";
import { parseSklady, portret } from "./parse-sklady";

const HEAD = "organ,imię i nazwisko,funkcja,funkcja EN,e-mail\n";

describe("parseSklady", () => {
  it("szablon do wklejenia daje dokładnie to samo co kopia w kodzie", () => {
    const { items, errors } = parseSklady(readFileSync("docs/szablony/tresci-sklady.csv", "utf8"));
    expect(errors).toEqual([]);
    expect(items).toEqual(SKLADY_Z_KODU);
  });

  it("opisuje złe wiersze, a dobre zostawia", () => {
    const { items, errors } = parseSklady(
      HEAD + "Rada,Jan Nowak,,,\nZarząd,Jan Nowak,,,\nRUSS,,,,\nRUSS,Jan Nowak,,,\nRUSS,Jan Nowak,,,\nSKW,Anna Nowak,Członkini,,zly-adres\n",
    );
    expect(items.map((o) => [o.organ, o.name, o.email])).toEqual([
      ["russ", "Jan Nowak", undefined],
      ["skw", "Anna Nowak", undefined],
    ]);
    expect(errors.map((e) => e.line)).toEqual([2, 3, 4, 6, 7]);
    expect(items[1].role).toEqual({ pl: "Członkini", en: "Członkini" });
  });

  it("nieznana osoba nie dostaje cudzego zdjęcia", () => {
    expect(portret("Jan Nowak", "zarzad")).toBeUndefined();
    expect(portret("Mateusz Szczepański", "russ")).toBeUndefined();
    // Radna, która weszła do Zarządu, zachowuje pełny portret z RUSS.
    expect(portret("Karolina Bąk", "zarzad")).toBe("/photos/russ/karolina-bak.webp");
  });
});

describe("zlozSklady", () => {
  it("bez wierszy Zarządu bierze kopię z kodu, a pusta SKW zostaje pusta", () => {
    const { sklady, braki } = zlozSklady(parseSklady(HEAD + "RUSS,Jan Nowak,,,\n").items);
    expect(sklady.chair.name).toBe("Karol Vogel");
    expect(braki).toEqual(["Przewodniczący", "Wiceprzewodniczący", "Zarząd"]);
    expect(sklady.russ).toHaveLength(1);
    expect(sklady.election).toEqual([]);
  });

  it("znajduje osobę po obszarze", () => {
    const { sklady } = zlozSklady(SKLADY_Z_KODU);
    expect(["projects", "pr", "hr", "teaching", "branch", "external"].map((a) => osobaOd(sklady, a as never)?.name)).toEqual([
      "Julia Pytel", "Alicja Góralska", "Lena Kwoka", "Martyna Staniszewska", "Szymon Woźniak", "Zuzanna Bąk",
    ]);
  });
});
