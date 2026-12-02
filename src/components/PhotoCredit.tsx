import styles from "./PhotoCredit.module.css";

/**
 * Podpis fotografa w prawym dolnym rogu zdjęcia („fot. gr_bartek”). Rodzic
 * musi mieć `position: relative`. Ciemne półprzezroczyste tło trzyma kontrast
 * białego napisu na jasnych i ciemnych kadrach.
 *
 * `hidden` - gdy ten sam podpis czytnik ekranu dostaje w innym miejscu (np. w
 * podpisie podglądu), żeby nie powtarzać go w nazwie każdej miniatury.
 */
export function PhotoCredit({ text, hidden = false }: { text: string; hidden?: boolean }) {
  return (
    <span className={styles.credit} aria-hidden={hidden || undefined}>
      {text}
    </span>
  );
}
