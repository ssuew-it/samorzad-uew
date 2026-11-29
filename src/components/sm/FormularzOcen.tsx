"use client";

import { useEffect, useId, useRef, useState, useTransition } from "react";
import { CheckCircle, LockSimple, PaperPlaneTilt } from "@phosphor-icons/react";
import { wyslijOceny, type WyslijOcenyResult } from "@/app/actions/sm";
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
  komentarz: string;
  odpowiedzi: Record<string, string>;
}

/** Teksty wyspy - gotowe z serwera (bez przestrzeni tłumaczeń w przeglądarce). */
export interface EtykietyFormularza {
  uzasadnienie: string;
  brakOceny: string;
  brakOcenSuma: string;
  wyroznienie: string;
  wyroznienieHint: string;
  bezWyroznienia: string;
  pytaniaKoncowe: string;
  pytaniaKoncoweHint: string;
  komentarz: string;
  wyslij: string;
  zapiszZmiany: string;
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
  const [komentarz, setKomentarz] = useState(zapisane?.komentarz ?? "");
  const [braki, setBraki] = useState<string[]>([]);
  const doSkupienia = useRef<string | null>(null);
  const [wynik, setWynik] = useState<WyslijOcenyResult | null>(null);
  const [pending, startTransition] = useTransition();

  // Fokus na pierwszą osobę bez oceny - dopiero po renderze, żeby komunikat
  // przy polu (aria-describedby) już istniał, gdy czytnik ogłosi pole.
  // Każda próba wysyłki ustawia nową tablicę `braki`, więc efekt rusza za każdym razem.
  useEffect(() => {
    if (!doSkupienia.current) return;
    document.getElementById(`${uid}-${doSkupienia.current}-0`)?.focus();
    doSkupienia.current = null;
  }, [braki, uid]);

  const oddane = wynik?.status === "ok" || (wynik === null && zapisane !== null);
  const blad = wynik && wynik.status !== "ok" ? etykiety.bledy[wynik.status] : "";
  const tylkoOdczyt = !otwarte;

  function wyslij() {
    const brakujace = oceniani.filter((o) => oceny[o.id] === null).map((o) => o.id);
    setBraki(brakujace);
    if (brakujace.length > 0) {
      setWynik(null);
      doSkupienia.current = brakujace[0];
      return;
    }

    const zgloszenie = {
      oceny: oceniani.map((o) => ({ ocenianyId: o.id, ocena: oceny[o.id] as number, uzasadnienie: uzasadnienia[o.id] ?? "" })),
      wyroznienieId: wyroznienie || null,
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
      {tylkoOdczyt && (
        <p className={styles.note}>
          <LockSimple size={20} weight="duotone" aria-hidden="true" className="shrink-0 text-accent" />
          {etykiety.zamkniete}
        </p>
      )}

      <ol className={styles.people}>
        {oceniani.map((o) => {
          const brak = braki.includes(o.id);
          const idBledu = `${uid}-${o.id}-blad`;
          const idUzas = `${uid}-${o.id}-uzas`;
          return (
            <li key={o.id}>
              <fieldset className={styles.person} data-brak={brak || undefined} aria-describedby={brak ? idBledu : undefined}>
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
                  onChange={(e) => setUzasadnienia((s) => ({ ...s, [o.id]: e.target.value }))}
                  maxLength={LIMIT_TEKSTU}
                  rows={2}
                  readOnly={tylkoOdczyt}
                  className={styles.textarea}
                />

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

      {braki.length > 0 && (
        <div role="alert" className={styles.error}>
          <p className="m-0">{etykiety.brakOcenSuma}</p>
          <ul className={styles.errorList}>
            {oceniani
              .filter((o) => braki.includes(o.id))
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

      {!tylkoOdczyt && (
        <div className={styles.actions}>
          <div role="status" className={styles.statusSlot}>
            {oddane && !pending && (
              <p className={styles.done}>
                <CheckCircle size={20} weight="duotone" aria-hidden="true" className="shrink-0" />
                {etykiety.oddane}
              </p>
            )}
          </div>
          <button type="submit" disabled={pending} className={styles.submit}>
            <PaperPlaneTilt size={18} weight="bold" aria-hidden="true" />
            {pending ? etykiety.wysylam : oddane ? etykiety.zapiszZmiany : etykiety.wyslij}
          </button>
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
