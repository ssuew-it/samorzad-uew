/**
 * Uruchamia migracje systemu motywacyjnego na bazie wskazanej przez DATABASE_URL.
 *
 * Importuje `MIGRACJE`/`migruj`/`dbZPoola` z `src/lib/sm/migracje.ts` - ten
 * moduł nie ma `import "server-only"` właśnie dlatego, że musi dać się
 * zaimportować tutaj, poza Next.js (paczka „server-only” nie jest w
 * node_modules jako taka - Next podstawia ją własnym aliasem bundlera, którego
 * plain Node nie ma). `src/lib/sm/db.ts` ma „server-only” i import tego pliku
 * spoza Next.js by się wysypał.
 *
 * Użycie: `vercel env pull`, potem `npm run sm:migrate`.
 */
import { Pool } from "@neondatabase/serverless";
import { dbZPoola, migruj } from "../src/lib/sm/migracje.ts";

const { DATABASE_URL } = process.env;

if (!DATABASE_URL) {
  console.error(
    "Brak DATABASE_URL. Pobierz zmienne środowiskowe: `vercel env pull`, potem uruchom `npm run sm:migrate` jeszcze raz.",
  );
  process.exit(1);
}

const pool = new Pool({ connectionString: DATABASE_URL });
const db = dbZPoola(pool);

try {
  await migruj(db);
  console.log("Migracje systemu motywacyjnego: gotowe.");
} finally {
  await pool.end();
}
