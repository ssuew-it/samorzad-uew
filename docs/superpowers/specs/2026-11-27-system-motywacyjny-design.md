# System motywacyjny - miesięczne oceny w projektach (Strefa Działacza)

Data: 2026-11-27. Ustalenia z Mikołajem w rozmowie (szkic „NOWY SM DRAFT”, arkusz „SYSTEM MOTYWACYJNY PROJEKTOWY 26/27”).

## Po co

Dziś projektowiec (osoba z rolą `projekty`) co miesiąc ręcznie tworzy osobny formularz Google dla każdej osoby w projekcie, bo każdy ocenia inny zestaw ludzi (10 osób w zarządzie projektu = 10 formularzy, z zespołem znacznie więcej). Ręcznie je wysyła, pilnuje, kto wypełnił, przypomina, a odpowiedzi z arkusza formularza przepisuje do arkusza systemu motywacyjnego, który liczy wyniki. To praca „z ery kamienia łupanego”.

Panel ma zautomatyzować to do maksimum: zbierać oceny, pilnować terminów, przypominać i liczyć wynik. Człowiek zostaje tam, gdzie jest potrzebny: projektowiec zakłada projekt, skład, terminy i treść dodatkowych pytań.

## Cele

- Każda osoba w projekcie po zalogowaniu do Strefy widzi **jeden formularz** z dokładnie tymi osobami, które ma ocenić w danym miesiącu.
- Okno ocen otwiera się samo 1. dnia miesiąca i zamyka 5. dnia; 24 h przed końcem przychodzi przypomnienie do osób, które jeszcze nie oddały ocen.
- Wyniki liczą się same według zasad z arkusza (średnia, wyróżnienie, mnożniki, kara za brak ocen).
- Projektowiec zakłada projekt i skład w panelu; nie tworzy już żadnych formularzy.
- Wyniki widzą tylko: projektowiec, KG danego projektu i superadmin.

## Nie-cele

- Oceniani **nie widzą** swoich ocen ani wyników (decyzja 27.11.2026, wariant 2).
- Brak sumy rocznej, nagród, rankingów między projektami (arkusz też ich nie liczy - zakładka PODSUMOWANIA jest pusta).
- Brak eksportu do arkusza w pierwszej wersji (można dołożyć później - patrz „Na później”).
- Nie zastępuje Karteczek Kaizen ani innych narzędzi Strefy.

## Anty-cele (porażka, nawet jeśli „działa”)

- Dane ocen dostępne z zewnątrz: przez adres strony, publiczny arkusz, odpowiedź API bez sprawdzenia uprawnień, pamięć podręczną CDN. **„Na ścieżce strony nie da się tego przechwycić”** - warunek nadrzędny.
- Panel spowalnia stronę publiczną albo resztę Strefy.
- Oceniany może poznać, kto i jak go ocenił.
- Formularz pokazuje komuś osoby, których nie powinien oceniać, albo pozwala ocenić siebie.

## Kto jest kim

Funkcje w projekcie (nazwy jak w arkuszu):

| Funkcja | Skrót | Uwagi |
|---|---|---|
| Koordynator | KG | jeden na projekt |
| Wicekoordynator | Wice KG | zero lub więcej |
| Członek Zarządu pionu | CZ | zarządza pionem (np. „Logistyka”), ma swój Team |
| Członek Teamu | Team | należy do jednego pionu / jednego CZ |
| Oceniający z zewnątrz | - | np. Wiceprzewodnicząca ds. Projektów; ocenia tylko KG, sam nie jest oceniany |

Wszyscy mają konta w domenie `samorzad.ue.wroc.pl` (potwierdzone 27.11.2026) - logują się do Strefy jak dziś, panel rozpoznaje osobę po adresie e-mail.

## Kto kogo ocenia (szkic z 27.11.2026)

- **KG** ocenia: cały zarząd projektu - wszystkich Wice KG i wszystkich CZ; Teamu nie ocenia (decyzja 27.11.2026).
- **Wice KG** ocenia: wszystkich w projekcie (KG, innych Wice KG, CZ, cały Team).
- **CZ** ocenia: cały zarząd projektu (KG, Wice KG, pozostałych CZ) i swój pion (swój Team).
- **Team** ocenia: swojego CZ, KG i Wice KG.
- **Oceniający z zewnątrz** ocenia: KG. Z legendy arkusza (Wiceprzewodnicząca ds. Projektów); w szkicu tego nie ma - zostaje, chyba że Mikołaj zdecyduje inaczej.
- Nikt nie ocenia siebie.

## Formularz oceny

Jeden formularz na osobę oceniającą, na miesiąc i projekt.

```
Ocena za listopad · Mosty Ekonomiczne        termin: 5 grudnia, 23:59
──────────────────────────────────────────────────────────────
Anna Nowak · Koordynatorka            [0 1 2 3 4 5 6 7 8 9 10]
  Uzasadnienie (nieobowiązkowe)       [..............................]
  + pytanie projektowca do tej osoby   [..............................]
Jan Kowalski · Wicekoordynator        [0 … 10]  + uzasadnienie
Ola Wiśniewska · Team                 [0 … 10]  + uzasadnienie
──────────────────────────────────────────────────────────────
Wyróżnienie miesiąca (nieobowiązkowe)  [wybierz osobę ▾]  (+2 pkt)
Pytania na koniec (sondaż)             [pytania projektowca]
Dodatkowy komentarz (nieobowiązkowy)   [..............................]
                                                   [ Wyślij oceny ]
```

- **Ocena:** liczba całkowita 0-10 (skala z szkicu i legendy; Mikołaj zaakceptował propozycję 27.11.2026). Obowiązkowa dla każdej osoby w formularzu.
- **Uzasadnienie:** nieobowiązkowe, tekst.
- **Pytania do konkretnych osób:** projektowiec może dopisać pytania przy wybranych osobach (w praktyce KG i Wice KG). Typ: tekst albo skala 0-10. **Nie wpływają na punkty** - to część sondażowa.
- **Pytania na koniec:** projektowiec może dopisać pytania do wszystkich oceniających w projekcie (sondaż). Też bez wpływu na punkty.
- **Wyróżnienie:** nieobowiązkowe, jedna osoba spośród ocenianych w tym formularzu.
- **Dodatkowy komentarz:** nieobowiązkowy.
- Oddane oceny można **poprawiać do końca okna**. Potem formularz jest tylko do odczytu („Oceny oddane …”).

## Kalendarz

- Okno ocen dla miesiąca M (np. listopad) trwa od **1. dnia miesiąca M+1, 00:00** do **5. dnia, 23:59** (czas Europe/Warsaw).
- **Przypomnienie:** mail do osób, które nie oddały ocen, ok. 24 h przed końcem okna (4. dnia wieczorem).
- **Mail na otwarcie okna:** 1. dnia - „Ocena za [miesiąc] jest otwarta”. *(propozycja - Mikołaj mówił o przypomnieniu; mail otwierający zastępuje dzisiejszą ręczną wysyłkę formularzy)*
- Po zamknięciu okna wyniki miesiąca są **liczone i zamrażane**, a projektowiec i KG dostają mail „Wyniki za [miesiąc] gotowe” z linkiem do panelu.
- **Korekta po zamknięciu:** projektowiec albo superadmin może poprawić skład (np. błędnie przypisaną osobę) i użyć „Przelicz miesiąc ponownie”; każde przeliczenie zapisuje się w historii (kto, kiedy). Oddanych ocen nie można zmieniać po zamknięciu okna. *(decyzja budującego)*
- Okno istnieje tylko dla miesięcy, w których projekt trwa (od miesiąca startu do miesiąca finałowego włącznie, według dat w projekcie).

## Liczenie wyniku (jak w arkuszu)

Dla osoby X w miesiącu M:

1. **Kara za brak ocen.** Jeśli oceniający A nie oddał formularza do końca okna:
   - każda osoba, którą A miał ocenić, dostaje od A ocenę **5**;
   - wynik A (średnia) to **5**, niezależnie od ocen, które sam dostał, i **bez punktów dodatkowych** - legenda: „przyznawane jest 5 … jej samej (nawet jeśli została nagrodzona przez innych większą ilością punktów)”. Mnożnik i ×0,5 stosują się normalnie. (W arkuszu: wrzesień, Emilia - oceny 9 i 5, średnia 5.)
2. **Średnia** = średnia arytmetyczna wszystkich ocen otrzymanych przez X (z ocenami zastępczymi 5).
3. **Punkty dodatkowe** = +2 za **każde** wyróżnienie otrzymane w tym miesiącu (wyróżnienia od kilku osób się sumują). Dodawane do średniej przed mnożnikiem - kolejność kolumn w arkuszu: średnia, punkty dodatkowe, mnożnik. *(decyzja budującego, do zmiany przy przeglądzie)*
4. **Mnożnik** zależny od skali projektu i funkcji X (tabela niżej); w **miesiącu finałowym** mnożnik finałowy (podwójny).
5. **Start w połowie miesiąca:** jeśli projekt zaczyna się w połowie miesiąca M, wynik końcowy × 0,5 (flaga ustawiana przez projektowca dla miesiąca startu).
6. **Wynik** = (średnia + punkty dodatkowe) × mnożnik × (0,5 jeśli start w połowie miesiąca). Zaokrąglenie do 2 miejsc po przecinku (arkusz: 6,80 × 3,2 = 21,76).

Osoba, której nikt nie ocenił (np. brak oceniających w składzie), nie ma wyniku za miesiąc - panel pokazuje to projektowcowi jako błąd składu.

### Mnożniki (z LEGENDY arkusza)

| Skala projektu | Przykłady | Zwykły miesiąc (KG / Zarząd / Team) | Miesiąc finałowy |
|---|---|---|---|
| Małe | Wigilia, Gala SSUEW, Przydziałki, Rekrutacja Wiosenna, UElcome, Transekonomik, Planer | 1,5 / - / 1,0 | 3,0 / - / 2,0 |
| Średnie | Rekrutacja Jesienna, Wyjazdy Komisji, Zjazd FUE, Dni Adaptacyjne, UE Party, GradUEtion, TWE | 1,6 / 1,5 / 1,3 | 3,2 / 3,0 / 2,6 |
| Większe | Animalia, Bal UE, Gala FUE, Finał TWE | 2,25 / 2,0 / 1,6 | 4,5 / 4,0 / 3,2 |
| Duże | Mosty Ekonomiczne, TEDx, Integrator, Adapciak, Juwenalia | 3,0 / 2,5 / 2,0 | 6,0 / 5,0 / 4,0 |

- „Zarząd” = CZ i Wice KG (w arkuszu Wicekoordynatorka ma mnożnik Zarządu, np. DA26: 1,5 / 3,0).
- Małe projekty nie mają mnożnika Zarządu - jeśli mały projekt ma CZ/Wice KG, używamy mnożnika Teamu. *(propozycja, do potwierdzenia)*
- Tabela mnożników jest **danymi w panelu** (edytowalna przez superadmina), nie stałą w kodzie - zasady mogą się zmienić w kolejnym roku.
- Godzina uruchomienia crona - decyzja budującego (wieczorem czasu polskiego, tak by przypomnienie wyszło ok. 24 h przed końcem okna).
- Oceniający z zewnątrz nie ma wyniku.

## Kto co widzi

| | Formularz | Status oddania (kto oddał) | Wyniki, oceny, uzasadnienia, sondaż | Kto kogo jak ocenił |
|---|---|---|---|---|
| Oceniający | swój | swój | - | - |
| KG projektu | swój | wszyscy w projekcie | swój projekt **bez własnego wiersza** (swoich ocen, uzasadnień i odpowiedzi o sobie nie widzi) | - |
| Projektowiec (`projekty`) | - | wszystkie projekty | wszystkie projekty | tak |
| Superadmin | - | wszystkie | wszystkie | tak |

- Oceniani nie widzą niczego o sobie (wariant 2).
- KG widzi oceny i uzasadnienia bez nazwisk oceniających.

## Panel projektowca

- Lista projektów roku akademickiego; dodawanie i edycja projektu:
  - nazwa, skala (Małe / Średnie / Większe / Duże), miesiąc startu (+ flaga „start w połowie miesiąca”), miesiąc finałowy;
  - skład: osoba (e-mail `@samorzad.ue.wroc.pl` + imię i nazwisko), funkcja, pion (dla CZ i Team); oceniający z zewnątrz;
  - zmiany składu w trakcie: dodanie osoby od miesiąca X, usunięcie od miesiąca Y (osoba nie jest oceniana ani nie ocenia w miesiącach poza swoim okresem);
  - **jedna funkcja (i jeden pion) na osobę w danym miesiącu.** Zmiana funkcji w trakcie projektu (np. awans z Teamu na CZ) = zakończenie jednego okresu i rozpoczęcie nowego od miesiąca X. Osoba w dwóch pionach jednocześnie - nie w pierwszej wersji. *(decyzja budującego)*
  - pytania do konkretnych osób i pytania na koniec (tekst / skala), możliwe do zmiany do otwarcia okna danego miesiąca.
- Podgląd: kto kogo ocenia w danym miesiącu (macierz wynikająca z zasad) - do sprawdzenia przed otwarciem okna.
- Podczas okna: kto oddał, kto nie; przycisk „przypomnij teraz” *(propozycja)*.
- Po oknie: tabela wyników jak w arkuszu (osoba, średnia, punkty dodatkowe, mnożnik, wynik) + uzasadnienia, odpowiedzi sondażowe, komentarze.

## Architektura (wariant 1, wybrany 27.11.2026)

**Podejścia rozważone:**
1. **Baza Neon Postgres przez Vercel Marketplace** - szybkie odczyty i zapisy, dane prywatne dostępne tylko dla serwera, transakcje przy jednoczesnych zapisach w ostatni dzień. **Wybrany** - najbardziej wydajny i bezpieczny, nie obciąża reszty strony.
2. Prywatny arkusz Google + Apps Script (jak Kaizen) - bez nowej usługi, ale 1-4 s na każde otwarcie i zapis, kolejka zapisów przy blokadzie, kruchy wobec ręcznych edycji, logika rozbita na dwa miejsca. Odrzucony (sprzeczny z warunkiem płynności).
3. Hybryda: wariant 1 + eksport wyników do arkusza - eksport do dołożenia później, nie teraz.

**Ustalone:**
- **Dane:** Neon Postgres (Vercel Marketplace, darmowy plan), region UE (Frankfurt, jak `fra1` strony). Dostęp wyłącznie z kodu serwera (`server-only`), połączenie przez zmienną środowiskową, leniwa inicjalizacja klienta (build nie może wymagać bazy).
- **Logowanie i uprawnienia:** istniejąca sesja Strefy (`getAccess`, `canSee`). Każda akcja i każda strona panelu sprawdza na serwerze: sesję, rolę (`projekty`/superadmin dla panelu projektowca) albo członkostwo w projekcie (dla formularza i widoku KG). Rola `projekty` już istnieje w `roles-core`.
- **Zadanie w tle:** Vercel Cron raz dziennie (plan Hobby pozwala na jedno uruchomienie na dobę) - mail na otwarcie (1., z nadrabianiem do 3.), przypomnienie (4., z nadrabianiem 5.), zamknięcie + liczenie + mail z wynikami (od 6.). Maile jednej akcji idą razem, w paczkach, z pilnowaniem czasu funkcji. Endpoint crona chroniony sekretem (`CRON_SECRET`).
- **Maile:** przez **osobny, mały Apps Script** na koncie Samorządu (wysyła z domeny Samorządu), z własnym adresem i sekretem (`SM_APPS_SCRIPT_URL`, `SM_APPS_SCRIPT_SECRET`). Jedno żądanie na całą wysyłkę (lista maili). `Code.gs` od formularzy zostaje nietknięty - decyzja 29.11.2026: wdrażanie jednego nie może psuć drugiego, bez obejść ze starą wersją skryptu, bez serii żądań na skrypt formularzy.
- **Wydajność:** panel to osobne trasy w `/strefa-dzialacza/...`, ładowane tylko po zalogowaniu; strona publiczna nie importuje niczego z panelu. Liczenie wyników raz, w cronie, zapis zamrożonych wyników - widok wyników tylko je czyta.
- **Bezpieczeństwo:** żadnych danych w adresie poza nieprzewidywalnymi identyfikatorami; strony i odpowiedzi panelu `no-store` (nic w CDN); oceniający przy ocenie widzi tylko imię, nazwisko i funkcję ocenianych; widok KG nie zawiera identyfikatorów oceniających.

**Zostawione budującemu:** schemat tabel, klient bazy / ORM i migracje, układ i wygląd ekranów (zgodnie z DESIGN.md i Strefą), treść maili, testy, nazwy tras.

## Na później

- Eksport wyników miesiąca do arkusza Google (hybryda).
- Suma roczna / podsumowania.
- Łączenie miesięcy (w arkuszu „CZERWIEC & LIPIEC” liczone razem, oceny do 20) - na razie każdy miesiąc osobno.

## Start i dane

- **Start:** od oceny za grudzień 2026 (okno 1-5 stycznia 2027). Ocena za listopad ostatni raz w arkuszu. Wcześniejszych miesięcy nie przenosimy - arkusz zostaje archiwum. Przed startem test na jednym projekcie (decyzja 27.11.2026).
- **Ochrona danych:** administratorem danych jest Uczelnia. Budujemy na Neon w regionie UE; przed startem krótka informacja do Inspektora Ochrony Danych Uczelni i notka w Polityce prywatności / Strefie o przetwarzaniu ocen (decyzja 27.11.2026). Jeśli IOD zgłosi zastrzeżenia - wracamy do tematu przed startem.

## Decyzje budującego (do sprawdzenia przy czytaniu)

- Wyróżnienia od kilku osób się sumują (+2 każde).
- Przy karze za brak ocen wynik = 5 bez punktów dodatkowych; mnożnik i ×0,5 normalnie.
- Po zamknięciu okna: „Przelicz miesiąc ponownie” z historią; oddanych ocen nie da się zmienić.
- Jedna funkcja i jeden pion na osobę w danym miesiącu; zmiana funkcji = nowy okres od miesiąca X.
- Mail na otwarcie okna (1.) oprócz przypomnienia (4.) i maila z wynikami (6.).
- Małe projekty: CZ / Wice KG z mnożnikiem Teamu (arkusz nie ma mnożnika Zarządu dla małych projektów).
- Godzina crona: wieczorem czasu polskiego.
