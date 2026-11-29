import { NextResponse } from "next/server";
import { czyBazaTestowa, getDb, trybTestowSm } from "@/lib/sm/db";
import { wstawFixture, wstawOcenyDniAdaptacyjne } from "@/lib/sm/fixture-testowa";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Tylko testy e2e: czyści bazę systemu motywacyjnego i wstawia fixture
 * (src/lib/sm/fixture-testowa.ts). Poza trybem testów (SM_PGLITE_DIR
 * i SM_TEST_SEED=1 bez DATABASE_URL - patrz playwright.config.ts
 * i src/lib/sm/wybor-bazy.ts) albo gdy baza nie jest PGlite, zwraca 404,
 * jakby trasy nie było. Przy DATABASE_URL (produkcja, .env.local z
 * `vercel env pull`) tabele nigdy nie są czyszczone.
 *
 * Ciało (opcjonalne): `{ "ocenyDniAdaptacyjne": true }` - dodatkowo komplet
 * formularzy za grudzień 2026 w projekcie „Dni Adaptacyjne”.
 */
export async function POST(req: Request) {
  if (!trybTestowSm()) return new NextResponse(null, { status: 404 });

  const db = await getDb();
  // Drugi bezpiecznik: czyścimy tabele wyłącznie na PGlite (nigdy na Neonie),
  // nawet gdyby trybTestowSm() kiedyś przepuścił złą konfigurację.
  if (!db || !czyBazaTestowa(db)) return new NextResponse(null, { status: 404 });

  let opcje: { ocenyDniAdaptacyjne?: unknown } = {};
  try {
    const tekst = await req.text();
    if (tekst) opcje = JSON.parse(tekst);
  } catch {
    return NextResponse.json({ ok: false }, { status: 400, headers: { "Cache-Control": "no-store" } });
  }

  // Cascade czyści wszystko, co zależy od projektów: skład, pytania,
  // formularze, oceny, wyniki, historię przeliczeń i wysyłek.
  await db.query("truncate table sm_projekty cascade");
  const ids = await wstawFixture(db);
  if (opcje.ocenyDniAdaptacyjne === true) await wstawOcenyDniAdaptacyjne(db, ids);

  return NextResponse.json({ ok: true, ids }, { headers: { "Cache-Control": "no-store" } });
}
