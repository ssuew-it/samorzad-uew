import styles from "./panel.module.css";

/**
 * Wynik akcji formularza panelu: potwierdzenie w stałym regionie `status`
 * (istnieje od początku, żeby czytnik ogłosił zmianę) i błąd jako `alert`.
 */
export function KomunikatAkcji({ ok, blad }: { ok: string; blad: string }) {
  return (
    <>
      <p role="status" className={styles.ok}>
        {ok}
      </p>
      {blad && (
        <p role="alert" className={styles.err}>
          {blad}
        </p>
      )}
    </>
  );
}
