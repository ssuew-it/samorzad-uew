import { describe, expect, it } from "vitest";
import { matchAudience } from "./audience-match";
import { najblizszyWariant, terminyDyplomowania } from "./dyplomowanie-terminy";
import { TERMINY_Z_KODU } from "./terminy";

const zKodu = terminyDyplomowania([]);

describe("terminy dyplomowania", () => {
  it("daty zgodne z pismem okólnym nr 3/2026", () => {
    const daty = Object.fromEntries(Object.entries(zKodu.warianty).map(([k, v]) => [k, [v.primary.start, v.final.start]]));
    expect(daty).toEqual({
      firstWinter: ["2027-01-11", "2027-02-28"],
      secondWinter: ["2027-02-11", "2027-02-28"],
      firstSummer: ["2027-06-07", "2027-09-30"],
      secondSummer: ["2027-07-05", "2027-09-30"],
      taxSummer: ["2027-07-30", "2027-09-30"],
    });
    expect(zKodu.bezObron.map((t) => [t.start, t.end])).toEqual([
      ["2026-11-07", "2027-01-17"],
      ["2027-03-27", "2027-05-09"],
      ["2027-07-17", "2027-09-12"],
    ]);
  });

  it("wiersz z arkusza wygrywa, brakujące biorą się z kodu", () => {
    const nowy = { ...zKodu.warianty.firstWinter.primary, start: "2028-01-10" };
    const t = terminyDyplomowania([nowy]);
    expect(t.warianty.firstWinter.primary.start).toBe("2028-01-10");
    expect(t.warianty.secondWinter.primary.start).toBe("2027-02-11");
    expect(t.bezObron).toHaveLength(3);
  });

  it("podpowiada najbliższy wariant, a dzień terminu jeszcze się liczy", () => {
    expect(najblizszyWariant(zKodu, "2026-12-23")).toBe("firstWinter");
    expect(najblizszyWariant(zKodu, "2027-01-11")).toBe("firstWinter");
    expect(najblizszyWariant(zKodu, "2027-01-12")).toBe("secondWinter");
    expect(najblizszyWariant(zKodu, "2027-08-01")).toBe("firstWinter");
  });

  it("w kalendarzu nie wyskakują każdemu studentowi danego stopnia", () => {
    for (const t of TERMINY_Z_KODU.filter((x) => x.id.startsWith("dyplom-"))) {
      for (const mode of ["S1", "S2"]) expect(matchAudience(t.audience!.pl, { mode, program: "FIR", year: "1" })).toBe("unknown");
    }
  });
});
