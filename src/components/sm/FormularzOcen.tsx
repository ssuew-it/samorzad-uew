"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CheckCircle, LockSimple, PaperPlaneTilt } from "@phosphor-icons/react";
import { wyslijOceny, type WyslijOcenyResult } from "@/app/actions/sm";
import { MIN_UZASADNIENIA } from "@/lib/sm/zasady";
import styles from "./sm.module.css";

/** Osoba do oceny - tylko to, co oceniający ma prawo zobaczyć (imię, nazwisko, funkcja). */
export interface OcenianyWidok {
  id: string;
  imieNazwisko: string;
  funkcja: string;
}

export interface PytanieWidok {
  id: string;
  czlonekId: string | null;
  tresc: string;
  typ: "tekst" | "skala";
}

export interface ZapisaneWidok {
  oceny: Record<string, { ocena: number; uzasadnienie: string }>;
  wyroznienieId: string | null;
  wyroznienieUzasadnienie: string;
  komentarz: string;
  odpowiedzi: Record<string, string>;
}

/** Teksty wyspy - gotowe z serwera (bez przestrzeni tłumaczeń w przeglądarce). */
export interface EtykietyFormularza {
  uzasadnienie: string;
  brakOceny: string;
  /** „Napisz uzasadnienie oceny, co najmniej 20 znaków.” */
  brakUzasadnienia: string;
  /** Surowy wzór licznika z miejscami {n} i {min}. */
  licznikUzasadnienia: string;
  brakOcenSuma: string;
  wyroznienie: string;
  wyroznienieHint: string;
  /** „Dlaczego wyróżniasz tę osobę? (obowiązkowe)” */
  wyroznienieUzasadnienie: string;
  brakUzasadnieniaWyroznienia: string;
  /** Ostrzeżenie przy przycisku: po wysłaniu nie da się poprawić. */
  przedWyslaniem: string;
  bezWyroznienia: string;
  pytaniaKoncowe: string;
  pytaniaKoncoweHint: string;
  komentarz: string;
  wyslij: string;
  wysylam: string;
  /** „Oceny oddane - możesz je poprawić do …” z gotową datą. */
  oddane: string;
  /** Notka trybu tylko do odczytu (okno zamknięte), z gotową datą. */
  zamkniete: string;
  bledy: Record<Exclude<WyslijOcenyResult["status"], "ok">, string>;
}

interface Props {
  projektId: string;
  oceniani: OcenianyWidok[];
  pytaniaOsob: PytanieWidok[];
  pytaniaKoncowe: PytanieWidok[];
  zapisane: ZapisaneWidok | null;
  otwarte: boolean;
  etykiety: EtykietyFormularza;
}

const SKALA = Array.from({ length: 11 }, (_, i) => i);
const LIMIT_TEKSTU = 2000;

/**
 * Formularz miesięcznej oceny: jedna skala 0-10 na osobę (obowiązkowa),
 * uzasadnienie i pytania projektowca przy osobach, wyróżnienie, pytania na
 * koniec i komentarz. Zapis przez akcję serwera `wyslijOceny`, która sama
 * sprawdza wszystko jeszcze raz - tutaj pilnujemy tylko kompletu ocen, żeby
 * od razu wskazać brakujące pole.
 */
export function FormularzOcen({ projektId, oceniani, pytaniaOsob, pytaniaKoncowe, zapisane, otwarte, etykiety }: Props) {
  const uid = useId();
  const [oceny, setOceny] = useState<Record<string, number | null>>(() =>
    Object.fromEntries(oceniani.map((o) => [o.id, zapisane?.oceny[o.id]?.ocena ?? null])),
  );
  const [uzasadnienia, setUzasadnienia] = useState<Record<string, string>>(() =>
    Object.fromEntries(oceniani.map((o) => [o.id, zapisane?.oceny[o.id]?.uzasadnienie ?? ""])),
  );
  const [odpowiedzi, setOdpowiedzi] = useState<Record<string, string>>(() => ({ ...(zapisane?.odpowiedzi ?? {}) }));
  const [wyroznienie, setWyroznienie] = useState(zapisane?.wyroznienieId ?? "");
  const [wyrUzas, setWyrUzas] = useState(zapisane?.wyroznienieUzasadnienie ?? "");
  const [komentarz, setKomentarz] = useState(zapisane?.komentarz ?? "");
  const [braki, setBraki] = useState<string[]>([]);
  const [krotkie, setKrotkie] = useState<string[]>([]);
  const [brakWyr, setBrakWyr] = useState(false);
  const doSkupienia = useRef<string | null>(null);
  const [wynik, setWynik] = useState<WyslijOcenyResult | null>(null);
  const [pending, startTransition] = useTransition();

  // Fokus na pierwsze pole do poprawy (skala albo uzasadnienie) - dopiero po
  // renderze, żeby komunikat przy polu (aria-describedby) już istniał, gdy
  // czytnik ogłosi pole. Każda próba wysyłki ustawia nowe tablice `braki`
  // i `krotkie`, więc efekt rusza za każdym razem. `doSkupienia` to id elementu.
  useEffect(() => {
    if (!doSkupienia.current) return;
    document.getElementById(doSkupienia.current)?.focus();
    doSkupienia.current = null;
  }, [braki, krotkie, brakWyr]);

  // Formularz oddaje się raz (uwagi z 15.12.2026) - po wysłaniu tylko do odczytu.
  const oddane = wynik?.status === "ok" || wynik?.status === "juz_oddane" || zapisane !== null;
  const blad = wynik && wynik.status !== "ok" ? etykiety.bledy[wynik.status] : "";
  const tylkoOdczyt = !otwarte || oddane;

  function wyslij() {
    const brakujace = oceniani.filter((o) => oceny[o.id] === null).map((o) => o.id);
    const zaKrotkie = oceniani.filter((o) => (uzasadnienia[o.id] ?? "").trim().length < MIN_UZASADNIENIA).map((o) => o.id);
    const wyrZaKrotkie = wyroznienie !== "" && wyrUzas.trim().length < MIN_UZASADNIENIA;
    setBraki(brakujace);
    setKrotkie(zaKrotkie);
    setBrakWyr(wyrZaKrotkie);
    // Najpierw brakująca ocena (bez niej nie ma czego uzasadniać), potem krótkie
    // uzasadnienie, na końcu uzasadnienie wyróżnienia.
    if (brakujace.length > 0 || zaKrotkie.length > 0 || wyrZaKrotkie) {
      setWynik(null);
      doSkupienia.current =
        brakujace.length > 0 ? `${uid}-${brakujace[0]}-0` : zaKrotkie.length > 0 ? `${uid}-${zaKrotkie[0]}-uzas` : `${uid}-wyr-uzas`;
      return;
    }

    const zgloszenie = {
      oceny: oceniani.map((o) => ({ ocenianyId: o.id, ocena: oceny[o.id] as number, uzasadnienie: uzasadnienia[o.id] ?? "" })),
      wyroznienieId: wyroznienie || null,
      wyroznienieUzasadnienie: wyroznienie ? wyrUzas : "",
      komentarz,
      // Puste odpowiedzi pomijamy - pytania są nieobowiązkowe, a pusta „skala” nie przeszłaby walidacji.
      odpowiedzi: [...pytaniaOsob, ...pytaniaKoncowe]
        .filter((p) => (odpowiedzi[p.id] ?? "").trim() !== "")
        .map((p) => ({ pytanieId: p.id, ocenianyId: p.czlonekId, odpowiedz: odpowiedzi[p.id] })),
    };
    startTransition(async () => setWynik(await wyslijOceny(projektId, zgloszenie)));
  }

  const ustawOdpowiedz = (id: string, v: string) => setOdpowiedzi((s) => ({ ...s, [id]: v }));

  return (
    <form
      className={styles.form}
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (!tylkoOdczyt && !pending) wyslij();
      }}
    >
      {!otwarte && (
        <p className={styles.note}>
          <LockSimple size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
          {etykiety.zamkniete}
        </p>
      )}

      <ol className={styles.people}>
        {oceniani.map((o) => {
          const brak = braki.includes(o.id);
          const brakUzas = krotkie.includes(o.id);
          const idBledu = `${uid}-${o.id}-blad`;
          const idUzas = `${uid}-${o.id}-uzas`;
          const idUzasBlad = `${uid}-${o.id}-uzas-blad`;
          const idLicznik = `${uid}-${o.id}-uzas-licznik`;
          const dlugosc = (uzasadnienia[o.id] ?? "").trim().length;
          return (
            <li key={o.id}>
              <fieldset className={styles.person} data-brak={brak || brakUzas || undefined} aria-describedby={brak ? idBledu : undefined}>
                <legend className={styles.personLegend}>
                  <span className={styles.personName}>{o.imieNazwisko}</span>
                  <span className="sr-only">, </span>
                  <span className={styles.personRole}>{o.funkcja}</span>
                </legend>

                <Skala
                  idBazowe={`${uid}-${o.id}`}
                  nazwa={`ocena-${o.id}`}
                  wartosc={oceny[o.id]}
                  wylaczone={tylkoOdczyt}
                  opisanePrzez={brak ? idBledu : undefined}
                  onChange={(n) => {
                    setOceny((s) => ({ ...s, [o.id]: n }));
                    if (brak) setBraki((b) => b.filter((x) => x !== o.id));
                  }}
                />
                {brak && (
                  <p id={idBledu} className={styles.fieldError}>
                    {etykiety.brakOceny}
                  </p>
                )}

                <label htmlFor={idUzas} className={styles.fieldLabel}>
                  {etykiety.uzasadnienie}
                </label>
                <textarea
                  id={idUzas}
                  value={uzasadnienia[o.id] ?? ""}
                  onChange={(e) => {
                    const v = e.target.value;
                    setUzasadnienia((s) => ({ ...s, [o.id]: v }));
                    if (brakUzas && v.trim().length >= MIN_UZASADNIENIA) setKrotkie((k) => k.filter((x) => x !== o.id));
                  }}
                  maxLength={LIMIT_TEKSTU}
                  rows={2}
                  readOnly={tylkoOdczyt}
                  required={!tylkoOdczyt}
                  aria-invalid={brakUzas || undefined}
                  aria-describedby={[brakUzas ? idUzasBlad : null, tylkoOdczyt ? null : idLicznik].filter(Boolean).join(" ") || undefined}
                  className={styles.textarea}
                />
                {!tylkoOdczyt && (
                  <p id={idLicznik} className={styles.hint} data-ok={dlugosc >= MIN_UZASADNIENIA || undefined}>
                    {etykiety.licznikUzasadnienia.replace("{n}", String(Math.min(dlugosc, MIN_UZASADNIENIA))).replace("{min}", String(MIN_UZASADNIENIA))}
                  </p>
                )}
                {brakUzas && (
                  <p id={idUzasBlad} className={styles.fieldError}>
                    {etykiety.brakUzasadnienia}
                  </p>
                )}

                {pytaniaOsob
                  .filter((p) => p.czlonekId === o.id)
                  .map((p) => (
                    <Pytanie
                      key={p.id}
                      idBazowe={`${uid}-p-${p.id}`}
                      pytanie={p}
                      wartosc={odpowiedzi[p.id] ?? ""}
                      tylkoOdczyt={tylkoOdczyt}
                      onChange={(v) => ustawOdpowiedz(p.id, v)}
                    />
                  ))}
              </fieldset>
            </li>
          );
        })}
      </ol>

      <div className={styles.extras}>
        <div>
          <label htmlFor={`${uid}-wyr`} className={styles.fieldLabel}>
            {etykiety.wyroznienie}
          </label>
          <p id={`${uid}-wyr-hint`} className={styles.hint}>
            {etykiety.wyroznienieHint}
          </p>
          <select
            id={`${uid}-wyr`}
            value={wyroznienie}
            onChange={(e) => setWyroznienie(e.target.value)}
            disabled={tylkoOdczyt}
            aria-describedby={`${uid}-wyr-hint`}
            className={styles.select}
          >
            <option value="">{etykiety.bezWyroznienia}</option>
            {oceniani.map((o) => (
              <option key={o.id} value={o.id}>
                {o.imieNazwisko}
              </option>
            ))}
          </select>
          {wyroznienie !== "" && (
            <>
              <label htmlFor={`${uid}-wyr-uzas`} className={styles.fieldLabel}>
                {etykiety.wyroznienieUzasadnienie}
              </label>
              <textarea
                id={`${uid}-wyr-uzas`}
                value={wyrUzas}
                onChange={(e) => {
                  const v = e.target.value;
                  setWyrUzas(v);
                  if (brakWyr && v.trim().length >= MIN_UZASADNIENIA) setBrakWyr(false);
                }}
                maxLength={LIMIT_TEKSTU}
                rows={2}
                readOnly={tylkoOdczyt}
                required={!tylkoOdczyt}
                aria-invalid={brakWyr || undefined}
                aria-describedby={[brakWyr ? `${uid}-wyr-uzas-blad` : null, tylkoOdczyt ? null : `${uid}-wyr-uzas-licznik`].filter(Boolean).join(" ") || undefined}
                className={styles.textarea}
              />
              {!tylkoOdczyt && (
                <p id={`${uid}-wyr-uzas-licznik`} className={styles.hint}>
                  {etykiety.licznikUzasadnienia
                    .replace("{n}", String(Math.min(wyrUzas.trim().length, MIN_UZASADNIENIA)))
                    .replace("{min}", String(MIN_UZASADNIENIA))}
                </p>
              )}
              {brakWyr && (
                <p id={`${uid}-wyr-uzas-blad`} className={styles.fieldError}>
                  {etykiety.brakUzasadnieniaWyroznienia}
                </p>
              )}
            </>
          )}
        </div>

        {pytaniaKoncowe.length > 0 && (
          <fieldset className={styles.survey}>
            <legend className={styles.fieldLabel}>{etykiety.pytaniaKoncowe}</legend>
            <p className={styles.hint}>{etykiety.pytaniaKoncoweHint}</p>
            {pytaniaKoncowe.map((p) => (
              <Pytanie
                key={p.id}
                idBazowe={`${uid}-p-${p.id}`}
                pytanie={p}
                wartosc={odpowiedzi[p.id] ?? ""}
                tylkoOdczyt={tylkoOdczyt}
                onChange={(v) => ustawOdpowiedz(p.id, v)}
              />
            ))}
          </fieldset>
        )}

        <div>
          <label htmlFor={`${uid}-kom`} className={styles.fieldLabel}>
            {etykiety.komentarz}
          </label>
          <textarea
            id={`${uid}-kom`}
            value={komentarz}
            onChange={(e) => setKomentarz(e.target.value)}
            maxLength={LIMIT_TEKSTU}
            rows={3}
            readOnly={tylkoOdczyt}
            className={styles.textarea}
          />
        </div>
      </div>

      {(braki.length > 0 || krotkie.length > 0) && (
        <div role="alert" className={styles.error}>
          <p className="m-0">{etykiety.brakOcenSuma}</p>
          <ul className={styles.errorList}>
            {oceniani
              .filter((o) => braki.includes(o.id) || krotkie.includes(o.id))
              .map((o) => (
                <li key={o.id}>{o.imieNazwisko}</li>
              ))}
          </ul>
        </div>
      )}
      {blad && (
        <p role="alert" className={styles.error}>
          {blad}
        </p>
      )}

      {brakWyr && braki.length === 0 && krotkie.length === 0 && (
        <p role="alert" className={styles.error}>
          {etykiety.brakUzasadnieniaWyroznienia}
        </p>
      )}

      {otwarte && (
        <div className={styles.actions}>
          {/* Region statusu stoi zawsze, żeby czytnik ogłosił „Oceny oddane” po wysłaniu. */}
          <div role="status" className={styles.statusSlot}>
            {oddane && !pending ? (
              <p className={styles.done}>
                <CheckCircle size={20} weight="duotone" aria-hidden="true" className="shrink-0" />
                {etykiety.oddane}
              </p>
            ) : (
              <p className={styles.hint}>{etykiety.przedWyslaniem}</p>
            )}
          </div>
          {!oddane && (
            <button type="submit" disabled={pending} className={styles.submit}>
              <PaperPlaneTilt size={18} weight="bold" aria-hidden="true" />
              {pending ? etykiety.wysylam : etykiety.wyslij}
            </button>
          )}
        </div>
      )}
    </form>
  );
}

function Skala({
  idBazowe,
  nazwa,
  wartosc,
  wylaczone,
  opisanePrzez,
  onChange,
}: {
  idBazowe: string;
  nazwa: string;
  wartosc: number | null;
  wylaczone: boolean;
  opisanePrzez?: string;
  onChange: (n: number) => void;
}) {
  return (
    <div className={styles.scale}>
      {SKALA.map((n) => (
        <label key={n} className={styles.scaleItem}>
          <input
            id={`${idBazowe}-${n}`}
            type="radio"
            name={nazwa}
            value={n}
            checked={wartosc === n}
            disabled={wylaczone}
            aria-describedby={opisanePrzez}
            onChange={() => onChange(n)}
            className={styles.scaleInput}
          />
          <span>{n}</span>
        </label>
      ))}
    </div>
  );
}

function Pytanie({
  idBazowe,
  pytanie,
  wartosc,
  tylkoOdczyt,
  onChange,
}: {
  idBazowe: string;
  pytanie: PytanieWidok;
  wartosc: string;
  tylkoOdczyt: boolean;
  onChange: (v: string) => void;
}) {
  if (pytanie.typ === "skala") {
    const n = /^(10|[0-9])$/.test(wartosc) ? Number(wartosc) : null;
    return (
      <fieldset className={styles.question}>
        <legend className={styles.fieldLabel}>{pytanie.tresc}</legend>
        <Skala
          idBazowe={idBazowe}
          nazwa={`pytanie-${pytanie.id}`}
          wartosc={n}
          wylaczone={tylkoOdczyt}
          onChange={(v) => onChange(String(v))}
        />
      </fieldset>
    );
  }
  return (
    <div className={styles.question}>
      <label htmlFor={idBazowe} className={styles.fieldLabel}>
        {pytanie.tresc}
      </label>
      <textarea
        id={idBazowe}
        value={wartosc}
        onChange={(e) => onChange(e.target.value)}
        maxLength={LIMIT_TEKSTU}
        rows={2}
        readOnly={tylkoOdczyt}
        className={styles.textarea}
      />
    </div>
  );
}
