// Imports UEW study plans from the public e-sylabus JSON API into
// public/data/programs.json. Run: npm run import:sylabus
// Notes: responses are cp1250 + double-JSON-encoded; endpoints are POST.

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { parsePlan, buildPrograms, levelLabel, cleanName, odczytajOdpowiedz, zniknietePlany } from "./esylabus-parse.mjs";

const BASE = "https://ue.e-sylabus.pl/";
const UA = "Mozilla/5.0 (compatible; SSUEW-calculator-import)";
const OUT = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "data", "programs.json");

let cookie = "";

async function login() {
  const r = await fetch(BASE + "ForStudents", { signal: AbortSignal.timeout(LIMIT_MS), headers: { "User-Agent": UA } });
  const set = typeof r.headers.getSetCookie === "function" ? r.headers.getSetCookie() : [];
  cookie = set.map((c) => c.split(";")[0]).join("; ");
}

const PROBY = 4;
const LIMIT_MS = 30_000;
// Przy tylu nieudanych planach serwer najpewniej leży - nie ma sensu czekać godziny.
const MAKS_BLEDOW = 5;

/** Ponawia zapytanie; po ostatniej nieudanej próbie rzuca błąd, nigdy nie udaje pustego planu. */
async function api(path, params) {
  for (let proba = 1; ; proba++) {
    try {
      return await zapytaj(path, params);
    } catch (e) {
      if (proba === PROBY) throw e;
      await new Promise((r) => setTimeout(r, 1000 * 2 ** proba));
      // Sesja mogła wygasnąć w trakcie długiego importu.
      await login().catch(() => {});
    }
  }
}

async function zapytaj(path, params) {
  const res = await fetch(BASE + path, {
    signal: AbortSignal.timeout(LIMIT_MS),
    method: "POST",
    headers: {
      "User-Agent": UA,
      "X-Requested-With": "XMLHttpRequest",
      "Content-Type": "application/x-www-form-urlencoded",
      Cookie: cookie,
    },
    body: new URLSearchParams(params).toString(),
  });
  const buf = Buffer.from(await res.arrayBuffer());
  return odczytajOdpowiedz(res.status, buf);
}

const slug = (s) => cleanName(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

async function main() {
  await login();
  const tree = await api("Sylabus/GetYearsAndDepartments", { loadCourses: "false", loadAuthors: "false" });
  if (!tree) throw new Error("GetYearsAndDepartments returned nothing");

  const yearName = new Map((tree.YearList || []).map((y) => [y.Ids, y.NazwaRocznika]));
  const fields = new Map();
  for (const dep of tree.DepartmentList || [])
    for (const f of dep.FieldOfStudyList || []) fields.set(f.Ids, f);

  const combos = new Map();
  for (const s of tree.SpecjalizationList || []) {
    if (!s.FieldOfStudyIds || !s.RocznikIds) continue;
    const key = `${s.FieldOfStudyIds}|${s.StopienStudiow}|${s.RocznikIds}`;
    const isBase = !String(s.NazwaSpecjalizacji || "").trim();
    if (!combos.has(key) || isBase) combos.set(key, s);
  }

  const entries = [];
  const modes = ["stacjonarne", "niestacjonarne"];
  const bledy = [];
  let done = 0, withData = 0, skipped = 0;
  const total = combos.size;

  for (const s of combos.values()) {
    done++;
    const field = fields.get(s.FieldOfStudyIds);
    if (!field) { skipped++; continue; }
    let plan;
    try {
      plan = await api("ForStudents/GetPlanOfStudies", {
        fieldOfStudy: s.FieldOfStudyIds, levelOfStudies: s.StopienStudiow, year: s.RocznikIds,
        specjalization: s.Ids, speciality: "", user: "", unitName: "", courseName: "",
      });
    } catch (e) {
      bledy.push(`${cleanName(field.NazwaKierunku)}, ${yearName.get(s.RocznikIds) || "?"}: ${e.message}`);
      if (bledy.length >= MAKS_BLEDOW) break;
      continue;
    }
    if (!plan) { skipped++; }
    else {
      const programName = cleanName(field.NazwaKierunku);
      const programId = (field.KodKierunku && String(field.KodKierunku).trim()) || slug(field.NazwaKierunku);
      const level = levelLabel(s.StopienStudiow, field.StudiaJednolite);
      const rocznik = yearName.get(s.RocznikIds) || "—";
      let any = false;
      for (const mode of modes) {
        const courses = parsePlan(plan, mode);
        if (courses.length) { entries.push({ programId, programName, level, mode, rocznik, courses }); any = true; }
      }
      if (any) withData++;
    }
    if (done % 25 === 0) console.log(`  ...${done}/${total} combos (${withData} with data)`);
    await new Promise((r) => setTimeout(r, 120));
  }

  if (bledy.length) {
    throw new Error(`e-sylabus nie oddał wszystkich planów, plik zostaje bez zmian:\n  ${bledy.join("\n  ")}`);
  }

  const programs = buildPrograms(entries);

  // Z tych danych liczy kalkulator średniej: zniknięcie planu, który już mamy,
  // wymaga świadomej zgody człowieka.
  const zniknely = existsSync(OUT) ? zniknietePlany(JSON.parse(readFileSync(OUT, "utf-8")), programs) : [];
  if (zniknely.length && !process.argv.includes("--pozwol-usunac")) {
    throw new Error(
      `import usunąłby ${zniknely.length} planów, plik zostaje bez zmian:\n  ${zniknely.join("\n  ")}\n` +
        "Jeśli to celowe: npm run import:sylabus -- --pozwol-usunac",
    );
  }

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(programs) + "\n", "utf-8");

  const courseCount = entries.reduce((n, e) => n + e.courses.length, 0);
  console.log(`\nDONE. combos=${total} withData=${withData} skipped=${skipped}`);
  console.log(`programs=${programs.length} planEntries=${entries.length} courses=${courseCount}`);
  console.log(`wrote ${OUT}`);
}

main().catch((e) => { console.error("IMPORT FAILED:", e); process.exit(1); });
