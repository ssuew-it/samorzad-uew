// Autoryzacja endpointu crona (/api/cron/sm). Osobny, czysty moduł - bez
// Next.js i bez bazy, żeby dało się go przetestować samodzielnie.
//
// Vercel Cron wysyła nagłówek `Authorization: Bearer <CRON_SECRET>`, gdy
// zmienna CRON_SECRET jest ustawiona w projekcie. Bez niej endpoint nie
// przyjmuje nikogo - inaczej każdy, kto zna adres, mógłby wywoływać wysyłkę.
import { timingSafeEqual } from "node:crypto";

export function autoryzujCron(naglowek: string | null, sekret: string | undefined): boolean {
  if (!sekret || !naglowek) return false;

  const oczekiwany = Buffer.from(`Bearer ${sekret}`);
  const podany = Buffer.from(naglowek);
  // Porównanie w stałym czasie (długość i tak nie jest tajemnicą).
  return podany.length === oczekiwany.length && timingSafeEqual(podany, oczekiwany);
}
