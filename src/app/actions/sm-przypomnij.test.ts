import { afterAll, beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { BazaTestowa } from "@/lib/sm/testowa-baza";
import { nowaBazaTestowa } from "@/lib/sm/testowa-baza";
import { wstawFixture, wstawOcenyDniAdaptacyjne, type FixtureIds } from "@/lib/sm/fixture-testowa";
import { zapiszFormularz } from "@/lib/sm/repo-oceny";

vi.setConfig({ testTimeout: 20000, hookTimeout: 20000 });

// Akcja dostaje sesję, bazę i zegar z modułów, które w testach podmieniamy.
const getAccess = vi.fn();
let db: BazaTestowa;
let teraz = new Date();
vi.mock("@/lib/access", () => ({ getAccess: () => getAccess() }));
vi.mock("@/lib/sm/db", () => ({ getDb: async () => db, smNow: async () => teraz }));
vi.mock("next/cache", () => ({ revalidatePath: () => {} }));

const { przypomnijTerazAkcja } = await import("./sm");

const W_OKNIE = new Date("2027-01-03T10:00:00+01:00");
const PO_OKNIE = new Date("2027-01-10T10:00:00+01:00");
const fetchMock = vi.fn();
let ids: FixtureIds;

const projektowiec = { session: { name: "P", email: "kontakt@samorzad.ue.wroc.pl" }, isSuperadmin: true, roles: [] };

beforeAll(async () => {
  db = await nowaBazaTestowa();
});

afterAll(async () => {
  await db.close();
});

beforeEach(async () => {
  await db.query("truncate table sm_projekty cascade");
  ids = await wstawFixture(db);
  teraz = W_OKNIE;
  getAccess.mockResolvedValue(projektowiec);
  vi.stubEnv("SM_APPS_SCRIPT_URL", "https://example.test/exec");
  vi.stubEnv("SM_APPS_SCRIPT_SECRET", "sekret-testowy");
  vi.stubGlobal("fetch", fetchMock);
  fetchMock.mockImplementation(async (_url: string, init: RequestInit) => {
    const { maile } = JSON.parse(init.body as string);
    return Response.json({ ok: true, wyslane: maile.length, bledy: [] });
  });
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const wyslaneAdresy = () => JSON.parse(fetchMock.mock.calls[0][1].body as string).maile.map((m: { do: string }) => m.do).sort();

describe("przypomnijTerazAkcja", () => {
  it("w trakcie okna: jedna paczka do oceniających bez formularza", async () => {
    const { kg, wice, czLogistyka } = ids.mosty;
    const zapis = await zapiszFormularz(
      db,
      ids.mosty.projektId,
      "team1@samorzad.ue.wroc.pl",
      {
        oceny: [kg, wice, czLogistyka].map((id) => ({ ocenianyId: id, ocena: 8, uzasadnienie: "" })),
        wyroznienieId: null,
        komentarz: "",
        odpowiedzi: [],
      },
      W_OKNIE,
    );
    expect(zapis.ok).toBe(true);

    expect(await przypomnijTerazAkcja(ids.mosty.projektId)).toEqual({ status: "ok", wyslane: 8, nieWyslane: 0 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(wyslaneAdresy()).not.toContain("team1@samorzad.ue.wroc.pl");
    expect(wyslaneAdresy()).toHaveLength(8);
    // Ręczne przypomnienie nie zajmuje slotu crona.
    expect(await db.query("select * from sm_wysylki")).toHaveLength(0);
  });

  it("wszyscy oddali - nic nie wysyła", async () => {
    await wstawOcenyDniAdaptacyjne(db, ids);
    expect(await przypomnijTerazAkcja(ids.dniAdaptacyjne.projektId)).toEqual({ status: "ok", wyslane: 0, nieWyslane: 0 });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("po zamknięciu okna - okno_zamkniete, bez wysyłki", async () => {
    teraz = PO_OKNIE;
    expect(await przypomnijTerazAkcja(ids.mosty.projektId)).toEqual({ status: "okno_zamkniete" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("projekt, który w miesiącu okna nie trwa - okno_zamkniete", async () => {
    // 3 lutego 2027: okno za styczeń; Dni Adaptacyjne skończyły się w grudniu.
    teraz = new Date("2027-02-03T10:00:00+01:00");
    expect(await przypomnijTerazAkcja(ids.dniAdaptacyjne.projektId)).toEqual({ status: "okno_zamkniete" });
  });

  it("bez poczty - brak_poczty", async () => {
    vi.stubEnv("SM_APPS_SCRIPT_URL", "");
    expect(await przypomnijTerazAkcja(ids.mosty.projektId)).toEqual({ status: "brak_poczty" });
  });

  it("odrzucona paczka - blad_poczty", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    fetchMock.mockResolvedValue(Response.json({ ok: false, blad: "brak_autoryzacji" }));
    expect(await przypomnijTerazAkcja(ids.mosty.projektId)).toEqual({ status: "blad_poczty" });
  });

  it("bez roli projektowca - forbidden; bez sesji - unauthorized; zły identyfikator - zle_dane", async () => {
    getAccess.mockResolvedValue({ ...projektowiec, isSuperadmin: false });
    expect(await przypomnijTerazAkcja(ids.mosty.projektId)).toEqual({ status: "forbidden" });
    getAccess.mockResolvedValue(null);
    expect(await przypomnijTerazAkcja(ids.mosty.projektId)).toEqual({ status: "unauthorized" });
    getAccess.mockResolvedValue(projektowiec);
    expect(await przypomnijTerazAkcja("nie-uuid")).toEqual({ status: "zle_dane" });
    expect(await przypomnijTerazAkcja("00000000-0000-4000-8000-000000000000")).toEqual({ status: "zle_dane" });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
