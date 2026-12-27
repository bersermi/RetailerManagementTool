// ============================================================================
// WHICH DISH OF HER MENU AN OFFER IS — A CONTRACT WITH POSTGRES. Card 208 of the board, on `0148`: said when she publishes, so what
// is set aside takes the supplies that dish takes.
//
// ⚠️ ONLY WHO WORKS THERE IS TOLD: a neighbour's read never says it. ⚠️ THE DATABASE NEVER REFUSES A PUBLICATION FOR IT: a dish that left
// the menu meanwhile is not kept, and the offer is published the same.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/206-recipes-contract.sh` runs it as it is.
// ============================================================================

/** `0148`'s read: any member. */
export const OFFER_DISHES = 'offer_dishes';

export interface OfferDishesArgs {
  readonly p_workspace_id: string;
}
export const offerDishesArgs = (kitchenId: string): OfferDishesArgs => ({ p_workspace_id: kitchenId });

/** A dish of her menu, and its size when it has them and she said which. */
export interface DelMenu {
  readonly platillo: string;
  readonly tamano: string | null;
}

/** What a line of `publish_listing` carries of it. ⚠️ No key at all when nobody said: the call is then the one it always was. `null`: she said it is none. */
export interface DelMenuBody {
  readonly dish_id?: string | null;
  readonly size_id?: string;
}
export const delMenuBody = (d: DelMenu | null | undefined): DelMenuBody => (d === undefined ? {} : d === null ? { dish_id: null } : { dish_id: d.platillo, ...(d.tamano === null ? {} : { size_id: d.tamano }) });

/** One line of one of her offers of the last month, numbered from one. `dicho` null: she said it is none of her menu. */
export interface PlatilloDeOferta {
  readonly dicho: DelMenu | null;
  readonly ofertaId: string;
  readonly linea: number;
}

/** The answer, or `undefined` when it is not one. A line it cannot read is left out, never the rest. */
export function platillosDeOfertasFrom(v: unknown): readonly PlatilloDeOferta[] | undefined {
  if (!Array.isArray(v)) return undefined;
  return v.flatMap((x: unknown): PlatilloDeOferta[] => {
    if (typeof x !== 'object' || x === null) return [];
    const o = x as Record<string, unknown>;
    if (typeof o.listing_id !== 'string' || typeof o.line_no !== 'number' || (o.dish_id !== null && typeof o.dish_id !== 'string')) return [];
    return [{ ofertaId: o.listing_id, linea: o.line_no, dicho: o.dish_id === null ? null : { platillo: o.dish_id, tamano: typeof o.size_id === 'string' ? o.size_id : null } }];
  });
}

export const DEL_MENU_KEY = ['cocina', 'platillos-de-ofertas'] as const;
export function delMenuKey(userId: string | null, kitchenId: string | null): readonly unknown[] {
  return [...DEL_MENU_KEY, userId ?? '', kitchenId ?? ''];
}
