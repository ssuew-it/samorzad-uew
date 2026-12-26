# Plan

Stan na 26.12.2026. Jedyna aktualna lista zadań. Starsze plany są w
[archiwum](archiwum/README.md).

## Najbliższe terminy

| Do kiedy | Co | Kto |
| --- | --- | --- |
| po świętach | prośba do IT Uczelni o rekord TXT dla `www.samorzad.ue.wroc.pl` | Samorząd |
| 1 stycznia | automatyczne odświeżenie planów studiów (ręczna próba 26.12 udana, bez zmian) | kod |
| 1-5 stycznia | pierwsze prawdziwe okno ocen w systemie motywacyjnym | projektowiec |

## Teraz: przygotowanie do przekazania

- [x] README, instrukcja przekazania i jeden plan zamiast czterech
- [x] terminy prac dyplomowych 2026/2027, do zmiany w arkuszu
- [x] wiersze dyplomowania wklejone do zakładki „Terminy”
- [x] wydarzenia 2027 wklejone do zakładki „Wydarzenia”
- [ ] dokładne dni przy wydarzeniach z „tak” w kolumnie „sam miesiąc”
- [x] spis kont i dostępów uzupełniony (poza repozytorium), czeka na następcę
- [ ] próba: osoba bez wiedzy technicznej przechodzi listę przekazania sama
- [x] składy (Zarząd, RUSS, Komisja Rewizyjna, SKW) w jednym miejscu, do zmiany w arkuszu
- [ ] zakładka „Składy” założona w arkuszu (do tego czasu strona bierze `src/lib/sklady.ts`)

## Teraz: szybkość strony

- [x] mniejsze pliki czcionek (123 → 63 KB na pierwszej wizycie)
- [x] pozostałe podstrony renderowane na serwerze; przeglądarka dostaje tylko interaktywne kawałki (26.12.2026). Wyjątek: Kalkulator średniej i lista Infopacków, bo w całości reagują na kliknięcia
- [x] zdjęcia w formacie AVIF (starsze przeglądarki dostają WebP pod tym samym adresem)
- [x] biblioteka animacji tylko na czterech stronach, które jej potrzebują; reszta animuje się CSS-em
- [x] test wielkości przycisków na telefonie w CI
- [x] tytuły stron do 60 znaków (wyjątek: strona główna po angielsku, bo to pełna nazwa Uczelni)
- [x] wszystkie podstrony sprawdzone w silnikach Safari i Firefoksa, na komputerze i telefonie (24.12.2026)
- [x] strona główna na telefonie: mniej JavaScriptu przy starcie: menu i strona główna bez biblioteki animacji
- [x] obchód wszystkich podstron w Safari i Firefoksie w CI

## Czeka na materiały

- portret Mateusza Szczepańskiego nie będzie dostarczony - zostają inicjały
- Współpraca: 15 zdjęć i logotyp ZOO
- nazwiska artystów do zdjęć z Juwenaliów
- klucz do asystenta AI ([URUCHAMIANIE.md](URUCHAMIANIE.md))
- wyrywkowe sprawdzenie numerów paragrafów w Infopackach z Regulaminem Studiów

## Pomysły do rozmowy

- przypomnienie mailem albo w kalendarzu o terminach, które student sam wybierze
- własna mapa kampusu z trasą do sali z planu zajęć
- logowanie przez USOS (wymaga zgody Uczelni)
