# System motywacyjny - informacja dla Inspektora Ochrony Danych

Samorząd Studentów Uniwersytetu Ekonomicznego we Wrocławiu uruchamia od
stycznia 2027 r. w Strefie Działacza (część strony samorzad.ue.wroc.pl
dostępna po zalogowaniu kontem @samorzad.ue.wroc.pl) moduł miesięcznych ocen
pracy w zespołach projektowych. Zastępuje on dotychczasowe formularze Google
i arkusz kalkulacyjny.

**Jakie dane:** imię i nazwisko oraz adres @samorzad.ue.wroc.pl członków
zespołów projektowych, ich funkcja w projekcie, oceny 0-10 wystawiane co
miesiąc innym członkom zespołu, nieobowiązkowe uzasadnienia i komentarze,
wyliczony wynik miesięczny.

**Cel:** wewnętrzny system motywacyjny Samorządu (docenianie pracy w
projektach).

**Gdzie:** baza danych Neon (Postgres) w regionie UE (Frankfurt), podpięta do
hostingu strony (Vercel). Dostęp do bazy ma wyłącznie serwer strony; dane nie
są dostępne publicznie. Powiadomienia e-mail wysyła skrypt Google na koncie
Samorządu, tylko na adresy @samorzad.ue.wroc.pl.

**Kto widzi:** osoba prowadząca projekty w Samorządzie (projektowiec) i
administrator Strefy - całość; Koordynator Generalny i Wicekoordynator
projektu - oceny i uzasadnienia pozostałych osób z projektu razem z imieniem i
nazwiskiem osoby, która je wystawiła (bez własnych ocen, bez średnich i
punktów; zmiana z 15.12.2026); osoby oceniane nie widzą swoich ocen.

**Jak długo:** do zakończenia roku akademickiego i rozliczenia systemu
motywacyjnego, potem dane projektu mogą zostać usunięte przez administratora.
(do potwierdzenia przez Samorząd)

Kontakt: kontakt@samorzad.ue.wroc.pl
