// ============================================================================
// MANY SHELF PRICES SAVED AT ONCE: the table's and her own list's, each through the outbox as one price is.
// ============================================================================

import { isoDay, type CatalogEntry, type UnitFactors } from '@/api/catalog';
import { porGuardar, type Cambios, type PorGuardar } from '@/api/priceTable';
import { queuePrice, type QueuedPrice } from '@/api/shelfPrice';
import { commitPrices } from '@/lib/commitRunner';
import { newWriteId, nowIso } from '@/lib/ids';
import { ES } from '@/strings';

/** The products whose price was saved. */
export function guardarPrecios(lista: PorGuardar['lista']): readonly string[] {
  const now = nowIso();
  const precios = lista
    .map(({ draft }) => queuePrice(draft, { id: newWriteId(), now }))
    .filter((price): price is QueuedPrice => price !== null);
  if (precios.length > 0) commitPrices(precios);
  return precios.map((price) => price.variantId);
}

/** What her own list leaves behind (`TraerLista`): its price changes saved, and the sentence that says so. */
export function guardarLoTraido(
  nuevos: readonly string[],
  precios: Cambios,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
  shopId: string,
): { readonly tocados: readonly string[]; readonly dicho: string } {
  const ids = guardarPrecios(porGuardar(precios, entries, factors, shopId, isoDay(new Date())).lista);
  return {
    tocados: [...nuevos, ...ids],
    dicho: [nuevos.length > 0 ? ES.suLista.listo(nuevos.length) : null, ids.length > 0 ? ES.tablaPrecios.guardados(ids.length) : null].filter(Boolean).join(' '),
  };
}
