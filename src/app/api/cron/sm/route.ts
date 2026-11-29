import { NextResponse } from "next/server";
import { uruchomCron } from "@/lib/sm/cron";
import { autoryzujCron } from "@/lib/sm/cron-auth";
import { getDb, smNow } from "@/lib/sm/db";
import { mailerSm } from "@/lib/sm/powiadomienia";

export const runtime = "nodejs";
// Zawsze na żądanie, nic z pamięci podręcznej - każde wywołanie to osobne uruchomienie.
export const dynamic = "force-dynamic";
// Wysyłka paczek przez Apps Script potrafi trwać minuty (ok. 0,3-1 s na mail).
// 300 s to domyślny i najwyższy limit funkcji Vercela z Fluid compute także na
// planie Hobby; uruchomCron pilnuje zapasu przed końcem (src/lib/sm/cron.ts).
export const maxDuration = 300;

const NAGLOWKI = { "Cache-Control": "no-store" };

/**
 * Codzienny cron systemu motywacyjnego (vercel.json, „crons”). Vercel wysyła
 * `Authorization: Bearer <CRON_SECRET>`; bez zgodnego nagłówka albo bez
 * CRON_SECRET w środowisku - 401. Bez bazy (system ocen jeszcze nie
 * włączony) - 200 `{ skipped: true }`, żeby Vercel nie raportował błędu.
 * Co robi i dlaczego da się go wywołać kilka razy dziennie - src/lib/sm/cron.ts.
 */
export async function GET(req: Request) {
  // Od tej chwili liczy się czas funkcji - cron nie zaczyna nowej paczki tuż przed końcem.
  const koniec = Date.now() + maxDuration * 1000;
  if (!autoryzujCron(req.headers.get("authorization"), process.env.CRON_SECRET)) {
    return NextResponse.json({ ok: false }, { status: 401, headers: NAGLOWKI });
  }

  try {
    const db = await getDb();
    if (!db) return NextResponse.json({ skipped: true }, { headers: NAGLOWKI });

    const wynik = await uruchomCron(db, await smNow(), mailerSm(), { koniec });
    return NextResponse.json({ ok: true, ...wynik }, { headers: NAGLOWKI });
  } catch (error) {
    console.error("[sm] Cron: nieoczekiwany błąd", { error: error instanceof Error ? error.message : String(error) });
    return NextResponse.json({ ok: false }, { status: 500, headers: NAGLOWKI });
  }
}
