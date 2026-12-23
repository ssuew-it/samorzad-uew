# Uruchamianie funkcji

Dla osoby technicznej: jak włączyć funkcje, które potrzebują konta albo klucza.
Pełna lista zmiennych jest w [ENV.md](ENV.md). Kluczy nigdy nie wpisuj do
repozytorium.

## Formularze - Google Apps Script (zamiast Formspree)

Trzy formularze (Kontakt, Rzecznik, Partnerzy) wysyłają teraz przez skrypt na
**Waszym koncie Google**. Zgłoszenie zapisuje się w arkuszu i przychodzi mailem.
Dane nie wychodzą poza konto Google Uczelni - to główny powód zmiany, obok
limitu 50 zgłoszeń miesięcznie w darmowym Formspree.

Dopóki nie ma zmiennych, formularze mówią wprost, że nie są uruchomione, i
podają adres e-mail - **nie udają, że wysyłają**.

### Krok po kroku

1. Na koncie Samorządu utwórz **nowy arkusz Google** (np. „Formularze - strona").
2. W arkuszu: **Rozszerzenia → Apps Script**.
3. Skasuj zawartość `Code.gs` i wklej całą treść pliku
   **`docs/apps-script/Code.gs`** z tego repozytorium.
4. Na górze skryptu, w `CONFIG`:
   - w `SEKRET` wpisz długi losowy ciąg (np. z `openssl rand -hex 32`);
   - sprawdź adresy w `ADRESACI` - zgłoszenia do Rzecznika idą na osobną
     skrzynkę i tak ma zostać.
5. **Wdróż → Nowe wdrożenie → typ: Aplikacja internetowa**:
   - *Wykonaj jako*: **ja** (konto Samorządu);
   - *Kto ma dostęp*: **Wszyscy** - to konieczne, żeby strona mogła wysłać
     zgłoszenie; bezpieczeństwa pilnuje sekret, nie ukrycie adresu.
6. Skopiuj adres wdrożenia - kończy się na **`/exec`**.
7. Przy pierwszym uruchomieniu Google poprosi o zgodę na wysyłkę maili —
   zaakceptuj.

### Co wklejasz do Vercela

Vercel → projekt → **Settings → Environment Variables** (Production i Preview):

| Zmienna | Wartość | Wklej |
|---|---|---|
| `APPS_SCRIPT_URL` | adres wdrożenia kończący się na `/exec` | |
| `APPS_SCRIPT_SECRET` | **dokładnie ten sam** ciąg co `CONFIG.SEKRET` | |

> Uwaga: w projekcie Dni Adaptacyjnych te dwie wartości są w `.env.example`
> zamienione miejscami (w `APPS_SCRIPT_URL` stoi identyfikator, a w
> `APPS_SCRIPT_SECRET` adres). Przy przepisywaniu łatwo to powielić - u nas
> `URL` to adres, `SECRET` to losowy ciąg.

Po wpisaniu obu zmiennych formularze ruszają same, bez zmian w kodzie.

### Czego już NIE trzeba

Umowa powierzenia z Formspree jest nieaktualna - nie korzystamy z tej usługi.
Podstawą pozostaje umowa, którą Uczelnia ma z Google dla Workspace.

---

## Asystent AI "Zapytaj Samorząd" - klucz Gemini albo Anthropic

Serwerowa część asystenta (`/api/asystent`) jest gotowa i odpowiada wyłącznie na
podstawie treści strony. Dopóki brakuje klucza, trasa zwraca uczciwy komunikat
„niedostępne" zamiast udawać, że działa. Wystarczy JEDEN z dwóch kluczy.

**Klatka wiedzy.** Asystent nie korzysta z wiedzy spoza serwisu. Claude cytuje
fragmenty stron natywnie. Gemini zwraca odpowiedź razem z dosłownymi cytatami,
a serwer sprawdza je przed wysłaniem: cytat, którego nie ma na stronie, albo
liczba, data, e-mail czy link spoza zacytowanych stron = odpowiedź odrzucona
i komunikat „tej informacji nie ma w serwisie” z linkiem do kontaktu.

### Wariant A - Gemini (na start)

**Tylko płatny plan.** Warunki Gemini API: *„You may use only Paid Services when
making API Clients available to users in the European Economic Area”* - darmowy
limit nie może obsługiwać strony dla studentów w Polsce. Płatny plan oznacza też,
że Google nie używa pytań do ulepszania swoich produktów.

1. [aistudio.google.com](https://aistudio.google.com) → **Get API key** →
   utwórz klucz w projekcie Google Cloud.
2. W tym projekcie włącz rozliczenia (**Billing**), najlepiej z budżetem
   i alertem (np. 50 zł/mc).
3. Vercel → **Settings → Environment Variables** → `GEMINI_API_KEY`
   (Production, ewentualnie Preview).

**Koszt:** ok. 25-30 tys. tokenów na pytanie (cały serwis jako kontekst),
przy gemini-3.8-flash ok. 2 centów (ok. 8 groszy); powtarzany początek
zapytania Google cache'uje automatycznie, więc zwykle mniej.

### Wariant B - Claude (docelowo)

1. [console.anthropic.com](https://console.anthropic.com) → **API Keys** →
   **Create Key** (klucz zaczyna się od `sk-ant-...`).
2. Vercel → `ANTHROPIC_API_KEY`, a przy obu kluczach dodatkowo
   `ASSISTANT_PROVIDER=anthropic` (bez tego wygrywa Gemini).

**Koszt:** korpus jest cache'owany po stronie Anthropic, typowe pytanie
ok. **8 groszy**, przy tysiącu pytań miesięcznie ok. **80 zł/mc**.

| Zmienna | Wklej wartość |
|---|---|
| `GEMINI_API_KEY` albo `ANTHROPIC_API_KEY` | |
| `ASSISTANT_PROVIDER` (opcjonalnie: `gemini` / `anthropic`) | |

**Po zmianie dostawcy popraw Politykę prywatności** (sekcje 3c, 4 i 5
w `messages/pl.json` i `messages/en.json`): wymienia dostawcę modelu z nazwy.
Do lokalnego developmentu klucz trafia do `.env.local` (jest w `.gitignore`).

---

## Ocena strony (okienko „Jak oceniasz nową stronę?”) - włączenie

Okienko jest gotowe w kodzie, ale WYŁĄCZONE, dopóki nie wykonasz dwóch kroków
w tej kolejności (odwrotna kolejność wysłałaby oceny mailem na kontakt@):

1. **Apps Script:** otwórz arkusz formularzy → Rozszerzenia → Apps Script,
   wklej aktualny `docs/apps-script/Code.gs` (doszła obsługa „opinia” - zakładka
   „Opinie”, bez maili) → Wdróż → Zarządzaj wdrożeniami → edytuj istniejące
   wdrożenie → Wersja: Nowa wersja → Wdróż. Adres wdrożenia się nie zmienia.
2. **Vercel:** Settings → Environment Variables → dodaj `OPINIE` = `1`
   (Production) → Redeploy. Okienko pojawia się po minucie na stronie, raz na
   użytkownika. Podgląd od razu: dowolna strona z `?opinia=teraz` w adresie.

Oceny trafiają do zakładki „Opinie” (data, gwiazdki, czy udało się znaleźć,
komentarz, strona, język). Wyłączenie: usuń `OPINIE` i zrób Redeploy.

---

## Karteczki Kaizen (Strefa Działacza) - włączenie

Strona z karteczkami (`/strefa-dzialacza/kaizen`) i kafelek w panelu są
gotowe. Żeby karteczki docierały do Zarządu, a tablica się wypełniała:

1. **Apps Script:** otwórz arkusz formularzy → Rozszerzenia → Apps Script,
   wklej aktualny `docs/apps-script/Code.gs` (doszła obsługa „kaizen” i
   „kaizen-tablica”) → Wdróż → Zarządzaj wdrożeniami → edytuj istniejące
   wdrożenie → Wersja: Nowa wersja → Wdróż. Adres się nie zmienia, w Vercelu
   nic nie trzeba ustawiać.
2. **Powiadomienia:** na górze skryptu w `CONFIG.KAIZEN_ADRESACI` wpisz
   skrzynkę Zarządu (kilka adresów po przecinku). Domyślnie stoi
   kontakt@samorzad.ue.wroc.pl; pusty napis wyłącza maile.
3. **Test:** w edytorze uruchom funkcję `testKaizen`. Powstanie zakładka
   „Kaizen” z jednym wierszem testowym (usuń go potem) i przyjdzie mail
   „[Kaizen] Nowa karteczka”.

**Aktualizacja 18.11.2026 - odpowiedzi ze Strefy:** wklej ponownie
`docs/apps-script/Code.gs` i wdróż nową wersję (jak w pkt 1). Doszły
„kaizen-wszystkie” i „kaizen-odpowiedz”: Zarząd odpowiada na karteczki na
stronie. Skrypt sam dopisze w zakładce „Kaizen” kolumnę „ID” i nada ją
istniejącym karteczkom przy pierwszym wejściu Zarządu na stronę. Do tego
czasu sekcja „Do odpowiedzi” pokaże komunikat, że nie udało się wczytać
karteczek.

Karteczki trafiają do PRYWATNEGO arkusza formularzy, nie do „Treści strony”
(tamten jest jawny dla każdego z linkiem). Do arkusza nie trafia autor -
tylko data, obszar i treść. Jak Zarząd z nimi pracuje: `docs/JAK-EDYTOWAC.md`,
sekcja „Karteczki Kaizen”.

---

## System motywacyjny (oceny miesięczne w projektach) - włączenie

Panel jest gotowy (Strefa Działacza: „Oceny miesięczne” i „System
motywacyjny”). Bez tych kroków pokazuje „System ocen nie jest jeszcze
włączony.” i nic nie zapisuje.

1. **Baza Neon:** Vercel → projekt strony → Storage → Neon (Marketplace) →
   Create, region **Frankfurt (eu-central-1)** → Connect do projektu. Vercel
   sam doda `DATABASE_URL`. Tabele zakłada sama strona przy pierwszym wejściu
   do panelu (nie trzeba nic uruchamiać). ✅ podłączone 29.11.2026.
2. **Cron:** ✅ `CRON_SECRET` dodany 29.11.2026. Gdyby trzeba go zmienić: w Vercelu zmienna `CRON_SECRET` (losowy ciąg, np.
   `openssl rand -hex 32`). Bez niej codzienne zadanie dostaje 401 i nie liczy
   wyników ani nie wysyła maili. Sprawdź też, że projekt ma włączone Fluid
   compute (Settings → Functions) - zadanie potrzebuje do 300 s.
3. **Maile - osobny skrypt** (nie ten od formularzy): na koncie Samorządu
   script.google.com → Nowy projekt → wklej `docs/apps-script/Powiadomienia-SM.gs`
   → w CONFIG wpisz `SEKRET` (co najmniej 32 znaki) i `ADRES_TESTOWY` →
   uruchom `testPowiadomien` (zgoda na wysyłanie poczty) → Wdróż → Nowe
   wdrożenie → Aplikacja internetowa, wykonuj jako: Ty, dostęp: Każdy →
   skopiuj adres `/exec`. W Vercelu: `SM_APPS_SCRIPT_URL` = ten adres,
   `SM_APPS_SCRIPT_SECRET` = ten sam sekret. `Code.gs` od formularzy zostaje
   bez zmian.
4. **Ochrona danych:** przed 1 stycznia 2027 wyślij Inspektorowi Ochrony
   Danych Uczelni krótką informację z `docs/sm-informacja-dla-iod.md`.
5. **Start:** projektowiec zakłada pierwszy projekt przed oknem 1-5 stycznia
   (ocena za grudzień). Instrukcja: `docs/JAK-EDYTOWAC.md`, „System motywacyjny”.
