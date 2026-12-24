import type { ComponentType } from "react";
import { RuchProvider } from "@/components/RuchProvider";

/**
 * Dokłada stronie bibliotekę animacji (motion). Potrzebują jej tylko strony,
 * których komponenty używają `m.*` - reszta animuje się samym CSS-em.
 *
 * Osobny plik, a nie withPageMessages: tamten importuje KAŻDA strona, więc sam
 * import RuchProvider wciągał ok. 20 KB kodu animacji wszędzie, także na główną.
 * Test scripts/i18n-client-namespaces.test.mjs pilnuje obu stron tej zasady.
 *
 * Użycie: `export default withPageMessages("/partnerzy", withRuch(PartnerzyPage));`
 */
export function withRuch<P extends object>(Page: ComponentType<P>) {
  const ZRuchem = (props: P) => (
    <RuchProvider>
      <Page {...props} />
    </RuchProvider>
  );
  ZRuchem.displayName = `withRuch(${Page.displayName ?? Page.name ?? "Page"})`;
  return ZRuchem;
}
