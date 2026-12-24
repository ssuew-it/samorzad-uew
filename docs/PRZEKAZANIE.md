# Przekazanie strony

Dla osoby, która przejmuje opiekę nad stroną Samorządu i **nie programuje**.
Nie musisz znać się na kodzie. Większość treści zmienia się w arkuszu Google, a
do reszty potrzebna jest osoba techniczna - tu przeczytasz, kiedy ją poprosić.

## Najważniejsze w pięciu zdaniach

1. Terminy, zarządzenia, uchwały, nabory, dyżury, wydarzenia i składy zmieniasz w
   arkuszu **„Treści strony”**. Instrukcja: [JAK-EDYTOWAC.md](JAK-EDYTOWAC.md).
2. Błąd w arkuszu nie zepsuje strony: zły wiersz zostanie pominięty, a **Strefa
   Działacza → Treści strony** pokaże, co poprawić.
3. Role w Strefie Działacza nadaje superadmin, czyli konto
   `kontakt@samorzad.ue.wroc.pl`.
4. Zdjęcia, teksty podstron i dokumenty PDF są w kodzie, więc zmienia
   je osoba techniczna.
5. Gdy strona przestanie działać, zacznij od sekcji [Gdy coś nie działa](#gdy-coś-nie-działa).

## Konta i dostępy

Uzupełnijcie tabelę podczas przekazania. **Haseł i kluczy tu nie wpisujcie**, bo
repozytorium jest publiczne. Trzymajcie je w menedżerze haseł Samorządu.

| Miejsce | Do czego służy | Kto ma dostęp (funkcja) |
| --- | --- | --- |
| Google Workspace `@samorzad.ue.wroc.pl` | poczta, Dysk, logowanie do Strefy | → |
| Arkusz „Treści strony” | terminy, zarządzenia, uchwały, nabory, dyżury, wydarzenia | → |
| Arkusz formularzy (**prywatny**) | zgłoszenia ze strony, opinie, karteczki Kaizen | → |
| Google Apps Script | wysyłka formularzy, maile systemu motywacyjnego, odświeżanie arkusza | → |
| Google Cloud | logowanie do Strefy przez Google | → |
| Vercel | hosting, ustawienia, cofanie wdrożeń, baza Neon | → |
| GitHub `ssuew-it/samorzad-uew` | kod strony | → |
| Dział IT Uczelni | domena `samorzad.ue.wroc.pl` | → |

**Zasada:** każde miejsce ma co najmniej dwie osoby z dostępem, a właścicielem
jest konto Samorządu, nie prywatne. Skrypty Google działają na koncie osoby,
która je wdrożyła: usunięcie tego konta zatrzyma formularze i maile.

## Co zmienisz bez kodu

| Co | Gdzie |
| --- | --- |
| Terminy roku, sesje, terminy prac dyplomowych | arkusz, zakładka „Terminy” |
| Skład Zarządu, RUSS, Komisji Rewizyjnej i SKW | arkusz, zakładka „Składy” |
| Dni z planem z innego dnia | „Zamiany dni” |
| Zarządzenia Przewodniczącego i wewnętrzne | „Zarządzenia”, „Zarządzenia wewnętrzne” |
| Posiedzenia i uchwały RUSS, uchwały SKW | „Posiedzenia RUSS”, „Uchwały RUSS”, „Uchwały SKW” |
| Nabory do Samorządu i projektów | „Rekrutacje” |
| Dyżury Dziekana i Prodziekanów | „Dyżury” |
| Wydarzenia w kalendarzu | „Wydarzenia” |
| Role i blokada dostępu do Strefy | Strefa Działacza (superadmin) |
| Kontakt w Deklaracji dostępności | Strefa Działacza (superadmin) |
| Projekty, składy i oceny miesięczne | Strefa Działacza → System motywacyjny (rola „projekty”) |
| Odpowiedzi na karteczki Kaizen | Strefa Działacza → Karteczki Kaizen (Zarząd) |

## O co prosisz osobę techniczną

- zdjęcia nowych osób, zmiana Rzecznika Praw Studenta, Dziekanów albo Władz Uczelni,
- zmiana tekstu na podstronie albo nowa podstrona,
- podmiana regulaminu lub innego PDF-u zapisanego na stronie,
- nowi partnerzy i organizacje studenckie,
- progi stypendiów na nowy rok,
- plan zajęć na nowy semestr.

W prośbie podaj **adres podstrony, dokładny nowy tekst i źródło** (link albo
dokument). Przy angielskiej wersji dołącz tłumaczenie albo napisz, że go nie masz.

## Kalendarz opiekuna strony

| Kiedy | Co zrobić | Kto |
| --- | --- | --- |
| Co tydzień | zajrzeć do Strefa Działacza → Treści strony, czy nie ma błędów | Ty |
| Po posiedzeniu RUSS | dopisać protokół i uchwały (Regulamin daje 14 dni) | Ty |
| 1. dnia miesiąca | GitHub sprawdza plany studiów; jeśli pojawi się Pull Request, ktoś musi go przejrzeć i zatwierdzić | osoba techniczna |
| 1-5 dnia miesiąca | okno ocen w systemie motywacyjnym (maile wychodzą same) | projektowiec |
| Początek semestru | nowe dyżury w arkuszu; prośba o import planu zajęć | Ty + osoba techniczna |
| Maj-czerwiec | terminy nowego roku w zakładce „Terminy” (harmonogram z BIP) | Ty |
| Wrzesień-październik | terminy prac dyplomowych (pismo okólne Dziekana ds. Studenckich), progi stypendiów, nowy Regulamin Studiów | Ty + osoba techniczna |
| Po wyborach | składy, zdjęcia, role w Strefie, dostępy z tabeli wyżej | Ty + osoba techniczna |

## Gdy coś nie działa

| Objaw | Co zrobić |
| --- | --- |
| Zmiana z arkusza się nie pokazała | arkusz → menu **Strona Samorządu → Odśwież stronę teraz**, potem Strefa Działacza → Treści strony |
| Strona zepsuła się po zmianie w kodzie | Vercel → Deployments → ostatnie dobre wdrożenie → **Instant Rollback**. Potem napisz do osoby technicznej |
| Cała strona nie odpowiada | sprawdź [vercel-status.com](https://www.vercel-status.com); jeśli tam wszystko działa, napisz do IT Uczelni (domena) i do osoby technicznej |
| Formularz pokazuje błąd | zgłoszenia przyjmujcie mailem na `kontakt@samorzad.ue.wroc.pl`; osoba techniczna sprawdza Apps Script → Wykonania |
| Ktoś nie może się zalogować | musi użyć konta `@samorzad.ue.wroc.pl`; sprawdź też, czy nie ma blokady w rolach |
| Ktoś odszedł z Samorządu | zablokuj konto w Google Workspace i dostęp w Strefie |

## Lista na dzień przekazania

- [ ] Tabela „Konta i dostępy” jest wypełniona, a każde miejsce ma dwie osoby.
- [ ] Nowa osoba sama zmieniła jeden wiersz w arkuszu i zobaczyła to na stronie.
- [ ] Nowa osoba zalogowała się do Strefy i widzi „Treści strony”.
- [ ] Klucze i sekrety są w menedżerze haseł Samorządu.
- [ ] Wiadomo, na czyim koncie działają skrypty Google.
- [ ] Wiadomo, kto jest osobą techniczną i jak szybko odpowiada.
- [ ] Nowa osoba wie, gdzie jest przycisk Instant Rollback.
- [ ] Osoby, które odchodzą, straciły dostęp po upływie okresu przejściowego.
