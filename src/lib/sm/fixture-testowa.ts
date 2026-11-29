// Fixture tylko dla testów: dwa projekty systemu motywacyjnego ze stałym
// składem, do użycia w repo-*.test.ts, a później w route'ie e2e `/api/sm/test-seed`
// (Task 8) i w innych testach. Bez „server-only" - dociąga go i tak repo-projekty.ts
// / repo-oceny.ts, ale ten moduł jako taki nie musi być serwerowy (sam fixture
// odpala się też z testów Vitest poza Next.js).
import type { Db } from "./db";
import { dodajCzlonka, zapiszProjekt } from "./repo-projekty";
import { zapiszFormularz } from "./repo-oceny";

const UTWORZONO_PRZEZ = "projektowiec@samorzad.ue.wroc.pl";

/** Rozpakowuje wynik `dodajCzlonka` - fixture ma nienakładające się okresy
 *  z założenia, więc `blad` tutaj oznacza błąd w samym fixture, nie w kodzie
 *  testowanym - rzucamy głośno, żeby nie przepuścić fixture'a po cichu. */
async function dodajCzlonkaAlboWyjatek(db: Db, projektId: string, c: Parameters<typeof dodajCzlonka>[2]): Promise<string> {
  const wynik = await dodajCzlonka(db, projektId, c);
  if (!wynik.ok) throw new Error(`wstawFixture: dodajCzlonka nie powiódł się (${wynik.blad})`);
  return wynik.id;
}

export interface FixtureIds {
  mosty: {
    projektId: string;
    kg: string;
    wice: string;
    czLogistyka: string;
    czPr: string;
    team1: string;
    team2: string;
    team3: string;
    team4: string;
    wiceprzewodniczaca: string;
  };
  dniAdaptacyjne: {
    projektId: string;
    kg: string;
    wice: string;
    cz1: string;
    cz2: string;
    team1: string;
    wiceprzewodniczaca: string;
  };
}

/** Wstawia dwa projekty fixture: „Mosty Ekonomiczne” (duży) i „Dni Adaptacyjne” (średni). */
export async function wstawFixture(db: Db): Promise<FixtureIds> {
  const mostyId = await zapiszProjekt(
    db,
    {
      nazwa: "Mosty Ekonomiczne",
      skala: "duze",
      startMiesiac: "2026-11",
      startWPolowie: false,
      finalMiesiac: "2027-03",
    },
    UTWORZONO_PRZEZ,
  );

  const okresMosty = { odMiesiaca: "2026-11", doMiesiaca: null as string | null };
  const kg = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "kg@samorzad.ue.wroc.pl",
    imieNazwisko: "Anna Koordynatorska",
    funkcja: "kg",
    pion: null,
    ...okresMosty,
  });
  const wice = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "wice@samorzad.ue.wroc.pl",
    imieNazwisko: "Bartosz Wicekoordynator",
    funkcja: "wice",
    pion: null,
    ...okresMosty,
  });
  const czLogistyka = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "cz.logistyka@samorzad.ue.wroc.pl",
    imieNazwisko: "Celina Logistyczna",
    funkcja: "cz",
    pion: "Logistyka",
    ...okresMosty,
  });
  const czPr = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "cz.pr@samorzad.ue.wroc.pl",
    imieNazwisko: "Dawid Piarowski",
    funkcja: "cz",
    pion: "PR",
    ...okresMosty,
  });
  const team1 = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "team1@samorzad.ue.wroc.pl",
    imieNazwisko: "Ewa Teamowa",
    funkcja: "team",
    pion: "Logistyka",
    ...okresMosty,
  });
  const team2 = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "team2@samorzad.ue.wroc.pl",
    imieNazwisko: "Filip Teamowy",
    funkcja: "team",
    pion: "Logistyka",
    ...okresMosty,
  });
  const team3 = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "team3@samorzad.ue.wroc.pl",
    imieNazwisko: "Gabriela Teamowa",
    funkcja: "team",
    pion: "PR",
    ...okresMosty,
  });
  const team4 = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "team4@samorzad.ue.wroc.pl",
    imieNazwisko: "Hubert Teamowy",
    funkcja: "team",
    pion: "PR",
    ...okresMosty,
  });
  const wiceprzewodniczacaMosty = await dodajCzlonkaAlboWyjatek(db, mostyId, {
    email: "wiceprzewodniczaca@samorzad.ue.wroc.pl",
    imieNazwisko: "Iga Wiceprzewodnicząca",
    funkcja: "zewnetrzny",
    pion: null,
    ...okresMosty,
  });

  const daId = await zapiszProjekt(
    db,
    {
      nazwa: "Dni Adaptacyjne",
      skala: "srednie",
      startMiesiac: "2026-10",
      startWPolowie: false,
      finalMiesiac: "2026-12",
    },
    UTWORZONO_PRZEZ,
  );

  const okresDa = { odMiesiaca: "2026-10", doMiesiaca: null as string | null };
  const daKg = await dodajCzlonkaAlboWyjatek(db, daId, {
    email: "da.kg@samorzad.ue.wroc.pl",
    imieNazwisko: "Jan Koordynator",
    funkcja: "kg",
    pion: null,
    ...okresDa,
  });
  const daWice = await dodajCzlonkaAlboWyjatek(db, daId, {
    email: "da.wice@samorzad.ue.wroc.pl",
    imieNazwisko: "Karolina Wicekoordynatorka",
    funkcja: "wice",
    pion: null,
    ...okresDa,
  });
  const daCz1 = await dodajCzlonkaAlboWyjatek(db, daId, {
    email: "da.cz1@samorzad.ue.wroc.pl",
    imieNazwisko: "Łukasz Programowy",
    funkcja: "cz",
    pion: "Program",
    ...okresDa,
  });
  const daCz2 = await dodajCzlonkaAlboWyjatek(db, daId, {
    email: "da.cz2@samorzad.ue.wroc.pl",
    imieNazwisko: "Maria Logistyczna",
    funkcja: "cz",
    pion: "Logistyka",
    ...okresDa,
  });
  const daTeam1 = await dodajCzlonkaAlboWyjatek(db, daId, {
    email: "da.team1@samorzad.ue.wroc.pl",
    imieNazwisko: "Natalia Programowa",
    funkcja: "team",
    pion: "Program",
    ...okresDa,
  });
  // Oceniający z zewnątrz - dopisany, żeby liczba oceniających KG w
  // wstawOcenyDniAdaptacyjne() wyszła na 5 (potrzebne do średniej 6,8, patrz niżej).
  const daWiceprzewodniczaca = await dodajCzlonkaAlboWyjatek(db, daId, {
    email: "da.wiceprzewodniczaca@samorzad.ue.wroc.pl",
    imieNazwisko: "Oskar Wiceprzewodniczący",
    funkcja: "zewnetrzny",
    pion: null,
    ...okresDa,
  });

  return {
    mosty: {
      projektId: mostyId,
      kg,
      wice,
      czLogistyka,
      czPr,
      team1,
      team2,
      team3,
      team4,
      wiceprzewodniczaca: wiceprzewodniczacaMosty,
    },
    dniAdaptacyjne: {
      projektId: daId,
      kg: daKg,
      wice: daWice,
      cz1: daCz1,
      cz2: daCz2,
      team1: daTeam1,
      wiceprzewodniczaca: daWiceprzewodniczaca,
    },
  };
}

// 3 stycznia 2027, w oknie ocen za grudzień 2026 (okno: 1-5 stycznia).
const TERAZ_OKNO_GRUDNIA = new Date("2027-01-03T10:00:00+01:00");

/**
 * Wstawia KOMPLETNE formularze za grudzień 2026 dla każdej oceniającej osoby
 * w projekcie „Dni Adaptacyjne”, tak żeby średnia KG wyszła dokładnie 6,8
 * (potrzebne do assercji w późniejszych taskach: 6,80 × 3,2 = 21,76 - mnożnik
 * finałowy „zarząd/kg" dla skali „srednie").
 *
 * KG jest oceniany przez 5 osób (Wice, CZ1, CZ2, Team1, oceniająca z zewnątrz)
 * - przy liczbach całkowitych 7+7+7+6+7=34, 34/5=6,8. Reszta ocen w tych
 * formularzach to dowolne poprawne wartości - potrzebne tylko do tego, żeby
 * formularze były KOMPLETNE (każdy oceniający ocenia całą swoją listę wg
 * kogoOcenia()).
 */
export async function wstawOcenyDniAdaptacyjne(db: Db, ids: FixtureIds): Promise<void> {
  const { kg, wice, cz1, cz2, team1, projektId } = ids.dniAdaptacyjne;

  const formularze: {
    email: string;
    oceny: { ocenianyId: string; ocena: number; uzasadnienie: string }[];
  }[] = [
    {
      email: "da.kg@samorzad.ue.wroc.pl",
      oceny: [
        { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
      ],
    },
    {
      email: "da.wice@samorzad.ue.wroc.pl",
      oceny: [
        { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
        { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
        { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
      ],
    },
    {
      email: "da.cz1@samorzad.ue.wroc.pl",
      oceny: [
        { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
        { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz2, ocena: 8, uzasadnienie: "" },
        { ocenianyId: team1, ocena: 8, uzasadnienie: "" },
      ],
    },
    {
      email: "da.cz2@samorzad.ue.wroc.pl",
      oceny: [
        { ocenianyId: kg, ocena: 7, uzasadnienie: "" },
        { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      ],
    },
    {
      email: "da.team1@samorzad.ue.wroc.pl",
      oceny: [
        { ocenianyId: kg, ocena: 6, uzasadnienie: "" },
        { ocenianyId: wice, ocena: 8, uzasadnienie: "" },
        { ocenianyId: cz1, ocena: 8, uzasadnienie: "" },
      ],
    },
    {
      email: "da.wiceprzewodniczaca@samorzad.ue.wroc.pl",
      oceny: [{ ocenianyId: kg, ocena: 7, uzasadnienie: "" }],
    },
  ];

  for (const f of formularze) {
    const wynik = await zapiszFormularz(
      db,
      projektId,
      f.email,
      { oceny: f.oceny, wyroznienieId: null, komentarz: "", odpowiedzi: [] },
      TERAZ_OKNO_GRUDNIA,
    );
    if (!wynik.ok) {
      throw new Error(`wstawOcenyDniAdaptacyjne: zapis formularza ${f.email} nie powiódł się (${wynik.blad})`);
    }
  }
}
