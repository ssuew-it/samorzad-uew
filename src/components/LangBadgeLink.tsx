/**
 * Plakietka z drugą wersją językową dokumentu (uchwały, zarządzenia): na /pl
 * prowadzi do wersji angielskiej („EN”), na /en do polskiego oryginału („PL”).
 * Stoi OBOK wiersza z głównym linkiem - linków nie wolno zagnieżdżać.
 * `small` - przy cichszych linkach (załącznikach uchwały), żeby nie rozpychać rzędu.
 */
export function LangBadgeLink({ href, locale, label, small = false }: { href: string; locale: "pl" | "en"; label: string; small?: boolean }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      lang={locale === "en" ? "pl" : "en"}
      className={`inline-flex ${small ? "min-h-8 min-w-9 px-1.5" : "min-h-11 min-w-11 px-2"} shrink-0 items-center justify-center self-center rounded border border-border-strong font-mono text-[0.75rem] font-semibold tracking-[0.06em] text-ink-primary transition-colors hover:border-accent hover:text-accent`}
    >
      {locale === "en" ? "PL" : "EN"}
      <span className="sr-only"> {label}</span>
    </a>
  );
}
