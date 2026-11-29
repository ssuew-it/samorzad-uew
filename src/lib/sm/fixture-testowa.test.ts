import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "./testowa-baza";
import { wstawFixture, wstawOcenyDniAdaptacyjne, type FixtureIds } from "./fixture-testowa";
import { nowaBazaTestowa } from "./testowa-baza";

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

let db: BazaTestowa;
let ids: FixtureIds;

beforeAll(async () => {
  db = await nowaBazaTestowa();
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.query("truncate table sm_projekty cascade");
  ids = await wstawFixture(db);
});

describe("wstawOcenyDniAdaptacyjne", () => {
  it("średnia ocen KG za grudzień 2026 wynosi dokładnie 6,8 (34 / 5 ocen)", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);

    const oceny = await db.query<{ ocena: number }>(
      `select o.ocena from sm_oceny o
       join sm_formularze f on f.id = o.formularz_id
       where f.projekt_id = $1 and f.miesiac = '2026-12' and o.oceniany_id = $2`,
      [ids.dniAdaptacyjne.projektId, ids.dniAdaptacyjne.kg],
    );

    expect(oceny).toHaveLength(5);
    const suma = oceny.reduce((acc, o) => acc + Number(o.ocena), 0);
    expect(suma / oceny.length).toBeCloseTo(6.8, 10);
  });

  it("każdy aktywny członek projektu ma oddany komplet ocen za grudzień 2026", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);

    const formularze = await db.query<{ oceniajacy_id: string }>(
      "select oceniajacy_id from sm_formularze where projekt_id = $1 and miesiac = '2026-12'",
      [ids.dniAdaptacyjne.projektId],
    );
    expect(formularze).toHaveLength(6); // kg, wice, cz1, cz2, team1, zewnętrzna
  });
});
