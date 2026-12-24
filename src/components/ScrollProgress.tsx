/**
 * Cienki pasek postępu czytania u góry strony. Czysty CSS (`.postep`
 * w globals.css, `animation-timeline: scroll()`), bez skryptu. Przeglądarka,
 * która tego nie umie, po prostu paska nie pokazuje.
 */
export function ScrollProgress() {
  return <div aria-hidden="true" className="postep fixed left-0 right-0 top-0 z-[60] h-[2px] origin-left bg-accent" />;
}
