/**
 * Powiadomienia systemu motywacyjnego (oceny miesięczne w projektach).
 *
 * To OSOBNY projekt Apps Script - nie wklejaj tego do skryptu formularzy
 * (Code.gs). Dzięki temu wdrożenie jednego nie psuje drugiego.
 *
 * Jak włączyć:
 * 1. Na koncie Samorządu: script.google.com -> Nowy projekt. Wklej cały ten
 *    plik w miejsce domyślnego kodu.
 * 2. W CONFIG niżej wpisz SEKRET (losowy ciąg, co najmniej 32 znaki - z domyślnym
 *    skrypt nie wyśle niczego) i ADRES_TESTOWY.
 * 3. Uruchom funkcję testPowiadomien (lista funkcji u góry -> Uruchom) i zgódź
 *    się na uprawnienia do wysyłania poczty. Na ADRES_TESTOWY przyjdzie mail.
 * 4. Wdróż -> Nowe wdrożenie -> Aplikacja internetowa. „Wykonuj jako”: Ja,
 *    „Kto ma dostęp”: Każdy. Skopiuj adres wdrożenia.
 * 5. W Vercelu: SM_APPS_SCRIPT_URL = adres wdrożenia, SM_APPS_SCRIPT_SECRET =
 *    ten sam SEKRET co tutaj.
 *
 * Strona wysyła jednym żądaniem całą paczkę maili:
 *   { secret, maile: [{ do, temat, tresc, link }, ...] }
 * Skrypt przyjmuje tylko adresy w domenie Samorządu i odpowiada
 *   { ok: true, wyslane, bledy }   (bledy - maile odrzucone albo niewysłane)
 * albo { ok: false, blad } przy złym sekrecie lub złym formacie.
 *
 * Google ogranicza liczbę maili wysyłanych dziennie przez MailApp (ile
 * zostało, pokazuje MailApp.getRemainingDailyQuota()). Mail ponad limit
 * trafia do „bledy”, reszta paczki idzie normalnie.
 */

const CONFIG = {
  // Ten sam ciąg co SM_APPS_SCRIPT_SECRET w Vercelu. Inny niż sekret formularzy.
  SEKRET: "WSTAW_TEN_SAM_SEKRET_CO_W_VERCELU",

  // Nazwa nadawcy widoczna w skrzynce.
  NADAWCA_NAZWA: "Strona Samorządu Studentów",

  // Dokąd testPowiadomien wysyła mail próbny.
  ADRES_TESTOWY: "kontakt@samorzad.ue.wroc.pl",
};

const DOMENA = "@samorzad.ue.wroc.pl";
const MAKS_MAILI = 300;
const MAKS_TEMAT = 200;
const MAKS_TRESC = 4000;

/**
 * TEST - uruchom TĘ funkcję w edytorze. Symuluje żądanie ze strony z poprawnym
 * sekretem i jednym mailem na CONFIG.ADRES_TESTOWY. Wynik w „Dzienniku wykonania”.
 *
 * Nie uruchamiaj ręcznie doPost ani wyslijJeden - dostają dane ze strony.
 */
function testPowiadomien() {
  const wynik = doPost({
    postData: {
      contents: JSON.stringify({
        secret: CONFIG.SEKRET,
        maile: [
          {
            do: CONFIG.ADRES_TESTOWY,
            temat: "TEST powiadomień systemu ocen - proszę zignorować",
            tresc: "Wiadomość testowa wysłana funkcją testPowiadomien.\n\nJeśli ją widzisz, skrypt działa.",
            link: "https://samorzad.ue.wroc.pl/pl/strefa-dzialacza/oceny",
          },
        ],
      }),
    },
  });
  Logger.log(wynik.getContent());
}

var ADRES_STRONY = "https://samorzad.ue.wroc.pl";
var SEKRET_DOMYSLNY = "WSTAW_TEN_SAM_SEKRET_CO_W_VERCELU";

function sekretUstawiony() {
  var sekret = String(CONFIG.SEKRET || "");
  return sekret !== SEKRET_DOMYSLNY && sekret.length >= 32;
}

function doPost(e) {
  try {
    if (!e || !e.postData) {
      throw new Error("doPost wywołane bez danych - do testów użyj funkcji testPowiadomien");
    }
    const dane = JSON.parse(e.postData.contents);

    // Bez zgodnego sekretu nic nie wychodzi - inaczej każdy, kto pozna adres
    // wdrożenia, mógłby wysyłać maile z konta Samorządu.
    // Domyślny sekret jest publiczny (stoi w repozytorium) - z nim skrypt nie
    // działa wcale, nawet przy zgodnym żądaniu. Krótki sekret też odrzucamy.
    if (!sekretUstawiony()) {
      return odpowiedz({ ok: false, blad: "sekret_nieustawiony" });
    }
    if (!dane || dane.secret !== CONFIG.SEKRET) {
      return odpowiedz({ ok: false, blad: "brak_autoryzacji" });
    }

    if (!Array.isArray(dane.maile) || dane.maile.length > MAKS_MAILI) {
      return odpowiedz({ ok: false, blad: "zla_lista_maili" });
    }

    let wyslane = 0;
    const bledy = [];
    dane.maile.forEach(function (mail, i) {
      const problem = sprawdzMail(mail);
      if (problem) {
        bledy.push("#" + i + ": " + problem);
        return;
      }
      // Jeden mail nie może zatrzymać reszty paczki (np. limit dzienny,
      // chwilowy błąd Google) - zapisujemy błąd i lecimy dalej.
      try {
        wyslijJeden(mail);
        wyslane += 1;
      } catch (err) {
        bledy.push("#" + i + " " + String(mail.do) + ": " + String(err));
      }
    });

    return odpowiedz({ ok: true, wyslane: wyslane, bledy: bledy });
  } catch (err) {
    return odpowiedz({ ok: false, blad: String(err) });
  }
}

/** Opis problemu z mailem albo pusty napis, gdy wszystko w porządku. */
function sprawdzMail(mail) {
  if (!mail || typeof mail !== "object") return "to nie jest mail";
  const adres = typeof mail.do === "string" ? mail.do.trim() : "";
  // Jeden adres, bez przecinków i spacji - nikt nie dopisze tu kilku odbiorców.
  if (!/^[^\s@,;<>]+@[^\s@,;<>]+$/.test(adres)) return "zły adres";
  if (adres.toLowerCase().slice(-DOMENA.length) !== DOMENA) return "adres spoza domeny Samorządu";
  if (typeof mail.temat !== "string" || !mail.temat.trim() || mail.temat.length > MAKS_TEMAT) return "zły temat";
  if (typeof mail.tresc !== "string" || !mail.tresc.trim() || mail.tresc.length > MAKS_TRESC) return "zła treść";
  // Tylko linki do strony Samorządu - nawet z wyciekłym sekretem nikt nie
  // wyśle z konta Samorządu maila z linkiem do obcej strony.
  if (typeof mail.link !== "string" || mail.link.indexOf(ADRES_STRONY + "/") !== 0) return "zły link";
  return "";
}

function wyslijJeden(mail) {
  const granat = "#0b1735";
  const akcent = "#2C4BFF";
  const szary = "#5b6478";
  const czcionka = "font-family:Arial,Helvetica,sans-serif;";
  const akapity = mail.tresc
    .split(/\n{2,}/)
    .map(function (akapit) {
      return (
        '<p style="' + czcionka + "font-size:15px;line-height:1.6;color:" + granat + ';margin:0 0 14px;">' +
        html(akapit).replace(/\n/g, "<br>") +
        "</p>"
      );
    })
    .join("");

  MailApp.sendEmail({
    to: mail.do.trim(),
    subject: mail.temat.trim(),
    body: mail.tresc + "\n\n" + mail.link,
    htmlBody:
      '<!doctype html><html lang="pl"><body style="margin:0;padding:24px 12px;background:#f3f5fa;">' +
      '<div style="max-width:600px;margin:0 auto;background:#ffffff;border-radius:12px;overflow:hidden;">' +
      '<div style="background:' + granat + ';padding:20px 26px;">' +
      '<div style="' + czcionka + 'font-size:12px;letter-spacing:1.5px;text-transform:uppercase;color:#9eb1ff;">Strefa Działacza · System motywacyjny</div>' +
      '<div style="' + czcionka + 'font-size:20px;font-weight:bold;color:#ffffff;margin-top:6px;">' + html(mail.temat) + "</div></div>" +
      '<div style="padding:22px 26px 24px;">' + akapity +
      '<a href="' + html(mail.link) + '" style="' + czcionka + "display:inline-block;margin-top:6px;background:" + akcent + ';color:#ffffff;font-size:15px;font-weight:bold;text-decoration:none;padding:12px 20px;border-radius:8px;">Otwórz w Strefie Działacza</a>' +
      '<div style="' + czcionka + "font-size:12px;line-height:1.5;color:" + szary + ';margin-top:18px;">Link nie działa? Skopiuj adres: ' + html(mail.link) + "</div>" +
      "</div></div></body></html>",
    name: CONFIG.NADAWCA_NAZWA,
  });
}

/** Tekst do wstawienia w HTML maila - bez tego treść mogłaby dopisać własne znaczniki. */
function html(tekst) {
  return String(tekst || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function odpowiedz(obiekt) {
  return ContentService.createTextOutput(JSON.stringify(obiekt)).setMimeType(ContentService.MimeType.JSON);
}
