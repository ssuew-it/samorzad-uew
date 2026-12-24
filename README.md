# Strona Samorządu Studentów UEW

Kod strony [samorzad.ue.wroc.pl](https://samorzad.ue.wroc.pl) - oficjalnego
serwisu Samorządu Studentów Uniwersytetu Ekonomicznego we Wrocławiu, po polsku
i po angielsku, razem ze Strefą Działacza (panel po zalogowaniu).

## Od czego zacząć

| Kim jesteś | Czytaj |
| --- | --- |
| Opiekujesz się stroną i **nie programujesz** | [docs/PRZEKAZANIE.md](docs/PRZEKAZANIE.md) |
| Chcesz zmienić termin, zarządzenie, nabór albo wydarzenie | [docs/JAK-EDYTOWAC.md](docs/JAK-EDYTOWAC.md) |
| Chcesz wiedzieć, co jest w planach | [docs/PLAN.md](docs/PLAN.md) |
| Programujesz | reszta tego pliku |

## Uruchomienie lokalne

Potrzebny Node.js 24.

```bash
npm ci
npm run dev
```

Strona działa pod `http://localhost:3000`. Nie potrzebuje żadnych kluczy: bez
nich pokazuje dane zapisane w kodzie, a formularze i logowanie mówią wprost, że
są wyłączone. Klucze opisuje [docs/ENV.md](docs/ENV.md).

## Z czego jest zrobiona

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, next-intl,
Motion. Hosting: Vercel. Baza systemu motywacyjnego: Neon (Postgres). Formularze
i maile: Google Apps Script na koncie Samorządu.

**Next.js 16 różni się od starszych wersji.** Przed zmianami zajrzyj do
`node_modules/next/dist/docs/`.

| Folder | Co tam jest |
| --- | --- |
| `src/app/[locale]/` | podstrony (jeden folder = jeden adres) |
| `src/app/api/`, `src/app/actions/` | trasy API i akcje serwera |
| `src/components/pages/` | treść i układ podstron |
| `src/lib/` | dane i logika, testy leżą obok plików (`*.test.ts`) |
| `src/lib/tresci/` | odczyt arkusza Google „Treści strony” |
| `src/lib/sm/` | system motywacyjny (oceny w projektach) |
| `messages/pl.json`, `messages/en.json` | wszystkie teksty |
| `public/` | zdjęcia, PDF-y, plany studiów |
| `scripts/` | importy danych i generatory plików |
| `tests/` | testy w przeglądarce (Playwright) |

## Zasady, które łatwo złamać

- **Teksty** tylko w `messages/`, zawsze w obu językach. W tekstach strony
  używamy zwykłego „-”, bez długich myślników.
- **Nowa podstrona** musi być owinięta w `withPageMessages`. Po zmianie użytych
  tekstów uruchom `npm run i18n:namespaces`.
- **Dostępność** (WCAG 2.2 AA) i `prefers-reduced-motion` są warunkiem wejścia.
- **Animacje:** najpierw CSS: `.wejscie` (nagłówki), `.reveal` (przewijanie), komponent
  `Zmiana` (podmiana treści panelu). Gdy to nie wystarczy: `m.*` z `motion/react`, nie
  `motion.*`, a strona w `withRuch` (`src/i18n/with-ruch.tsx`). Podstrony renderuje
  serwer, `"use client"` dostają tylko interaktywne fragmenty.
- **Daty i liczby** muszą mieć źródło. Gdy go nie ma, strona mówi „wkrótce”.
- Wygląd opisuje [DESIGN.md](DESIGN.md), odbiorców i ton [PRODUCT.md](PRODUCT.md).

## Sprawdzenie przed wypchnięciem

```bash
npx tsc --noEmit
npm run lint
npm test
OPINIE=1 APPS_SCRIPT_URL=https://example.invalid/exec APPS_SCRIPT_SECRET=browser-test-only npm run build
npx playwright test
```

Testy przeglądarkowe działają na gotowym buildzie. Te same kroki wykonuje CI
(`.github/workflows/ci.yml`). Po podbiciu `@playwright/test` podbij też wersję
obrazu w tym pliku.

## Wdrożenie

Wypchnięcie na `main` od razu wdraża stronę na produkcję. **Vercel nie czeka na
wynik CI**, więc sprawdzaj zmiany przed wypchnięciem. Zmiany samej dokumentacji i
testów nie uruchamiają wdrożenia. Cofnięcie: Vercel → Deployments → poprzednie
wdrożenie → Instant Rollback.

## Dane, które trzeba odświeżać

| Dane | Jak | Kiedy |
| --- | --- | --- |
| Plany studiów (kalkulator średniej) | GitHub Actions sam otwiera Pull Request; ręcznie `npm run import:sylabus` | 1. dnia miesiąca |
| Plan zajęć | `npm run import:plan` (otwiera okno przeglądarki, trzeba przejść kontrolę Cloudflare) | co semestr |
| Mapa kampusu | `npm run build:campus-map` | gdy zmieni się kampus |
| Czcionki | `python scripts/build-fonts.py` | po aktualizacji `@fontsource-variable/*` |
| Szablony arkusza | `node --experimental-strip-types scripts/szablon-tresci.mts` | po zmianie terminów w kodzie |

## Pozostałe dokumenty

- [docs/URUCHAMIANIE.md](docs/URUCHAMIANIE.md) - włączanie formularzy, ocen strony, Kaizen, systemu motywacyjnego i asystenta
- [docs/sm-informacja-dla-iod.md](docs/sm-informacja-dla-iod.md) - informacja o danych osobowych w systemie motywacyjnym
- [docs/a11y/](docs/a11y/) i [docs/mobile/](docs/mobile/) - audyty dostępności i wersji mobilnej
- [docs/superpowers/](docs/superpowers/) - projekty i plany wdrożonych funkcji (historia)
- [docs/archiwum/](docs/archiwum/) - plany sprzed otwarcia strony
