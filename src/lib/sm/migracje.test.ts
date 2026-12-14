import { describe, expect, it, vi } from "vitest";
import { migruj } from "./migracje";
import { nowaBazaTestowa } from "./testowa-baza";

// Każdy test tu tworzy własną instancję PGlite w ciele testu (nie w hooku) -
// pod obciążeniem (`npm test` odpala cały pakiet naraz, dziesiątki instancji
// PGlite równocześnie) domyślny limit 5 s bywał za krótki i test padał na
// timeout bez żadnej realnej regresji (patrz przegląd Task 4, runda 1).
vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

const TABELE = [
  "sm_projekty",
  "sm_czlonkowie",
  "sm_pytania",
  "sm_formularze",
  "sm_oceny",
  "sm_odpowiedzi",
  "sm_wyniki",
  "sm_przeliczenia",
  "sm_mnozniki",
  "sm_wysylki",
  "sm_rundy_testowe",
];

describe("migracje systemu motywacyjnego", () => {
  it("nowaBazaTestowa() tworzy wszystkie tabele", async () => {
    const db = await nowaBazaTestowa();

    for (const tabela of TABELE) {
      const wiersze = await db.query<{ exists: boolean }>(
        "select exists (select from information_schema.tables where table_name = $1) as exists",
        [tabela],
      );
      expect(wiersze[0]?.exists, `tabela ${tabela} powinna istnieć`).toBe(true);
    }

    await db.close();
  });

  it("drugie migruj() nic nie zmienia (idempotencja)", async () => {
    const db = await nowaBazaTestowa();

    // Druga migracja na już zmigrowanej bazie nie powinna rzucić błędu
    // (np. „relation already exists”) i nie powinna zduplikować seedu mnożników.
    await expect(migruj(db)).resolves.toBeUndefined();

    const mnozniki = await db.query("select * from sm_mnozniki");
    expect(mnozniki).toHaveLength(11);

    await db.close();
  });

  it("sm_mnozniki ma 11 wierszy (małe bez zarządu)", async () => {
    const db = await nowaBazaTestowa();

    const wszystkie = await db.query("select * from sm_mnozniki");
    expect(wszystkie).toHaveLength(11);

    const maleZarzad = await db.query("select * from sm_mnozniki where skala = 'male' and grupa = 'zarzad'");
    expect(maleZarzad).toHaveLength(0);

    await db.close();
  });

  it("sm_mnozniki: duze/kg/finalowy = 6.0", async () => {
    const db = await nowaBazaTestowa();

    const wiersze = await db.query<{ finalowy: string }>(
      "select finalowy from sm_mnozniki where skala = 'duze' and grupa = 'kg'",
    );
    expect(wiersze).toHaveLength(1);
    expect(Number(wiersze[0]?.finalowy)).toBe(6.0);

    await db.close();
  });

  it("insert oceny 11 rzuca błąd (check 0..10)", async () => {
    const db = await nowaBazaTestowa();

    const [projekt] = await db.query<{ id: string }>(
      `insert into sm_projekty (nazwa, skala, miesiac_startu, miesiac_finalowy, utworzono_przez)
       values ('Test', 'male', '2026-12', '2027-06', 'ktos@samorzad.ue.wroc.pl') returning id`,
    );
    const [oceniajacy] = await db.query<{ id: string }>(
      `insert into sm_czlonkowie (projekt_id, email, imie_nazwisko, funkcja, od_miesiaca)
       values ($1, 'a@samorzad.ue.wroc.pl', 'Osoba A', 'kg', '2026-12') returning id`,
      [projekt?.id],
    );
    const [oceniany] = await db.query<{ id: string }>(
      `insert into sm_czlonkowie (projekt_id, email, imie_nazwisko, funkcja, od_miesiaca)
       values ($1, 'b@samorzad.ue.wroc.pl', 'Osoba B', 'wice', '2026-12') returning id`,
      [projekt?.id],
    );
    const [formularz] = await db.query<{ id: string }>(
      `insert into sm_formularze (projekt_id, miesiac, oceniajacy_id) values ($1, '2026-12', $2) returning id`,
      [projekt?.id, oceniajacy?.id],
    );

    await expect(
      db.query("insert into sm_oceny (formularz_id, oceniany_id, ocena) values ($1, $2, 11)", [
        formularz?.id,
        oceniany?.id,
      ]),
    ).rejects.toBeTruthy();

    await db.close();
  });
});

describe("migruj - równoległe starty", () => {
  it("dwa wywołania naraz nie wywracają się i zapisują każdą migrację raz", async () => {
    const db = await nowaBazaTestowa();
    try {
      await Promise.all([migruj(db), migruj(db)]);
      const wiersze = await db.query<{ id: string }>("select id from sm_migracje order by id");
      expect(new Set(wiersze.map((w) => w.id)).size).toBe(wiersze.length);
    } finally {
      await db.close();
    }
  });
});
