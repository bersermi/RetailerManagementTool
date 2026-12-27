import type { Unidad } from '@/api/insumos';

// ============================================================================
// WHAT EACH DISH TAKES — A CONTRACT WITH POSTGRES. Card 206 of the board, on `0132`: of a dish, of one of its sizes and of an
// option, the supplies it uses, and how much of those she keeps by quantity. A sale adds the three together.
//
// ⚠️ EACH ONE IS SAVED WHOLE: what is left out of it is taken off. Those not sent stay as they were.
// ⚠️ HOW MUCH AND IN WHAT GO TOGETHER, OR NEITHER, which only names it. It travels as text, with three decimals at most.
//
// ⚠️ THIS FILE IMPORTS NOTHING BUT TYPES, so `docs/checks/206-recipes-contract.sh` runs it as it is.
// ============================================================================

/** `0132`'s two. */
export const KITCHEN_RECIPES = 'kitchen_recipes';
export const SAVE_RECIPES = 'save_recipes';

/** `save_recipes`: what it is of left her menu meanwhile. */
export const YA_NO_ESTA_EN_EL_MENU = 'TD043';

export const DE_QUE = ['platillo', 'tamano', 'opcion'] as const;
export type DeQue = (typeof DE_QUE)[number];

/** The most supplies one of them takes. */
export const INSUMOS_POR_RECETA = 40;

export interface LoQueLleva {
  readonly insumo: string;
  /** `null`: only named, and selling takes nothing off. */
  readonly cantidad: number | null;
  readonly unidad: Unidad | null;
  /** ⚠️ She measures the supply otherwise now: this takes nothing until it is written again. */
  readonly otraMedida: boolean;
}
export interface Receta {
  readonly de: DeQue;
  /** The dish, the size or the option. */
  readonly id: string;
  readonly lleva: readonly LoQueLleva[];
}
export interface Recetas {
  readonly seOfrece: boolean;
  readonly recetas: readonly Receta[];
}

export interface KitchenRecipesArgs {
  readonly p_workspace_id: string;
}
export const kitchenRecipesArgs = (kitchenId: string): KitchenRecipesArgs => ({ p_workspace_id: kitchenId });

export type RecetaNueva = Omit<Receta, 'lleva'> & { readonly lleva: readonly Omit<LoQueLleva, 'otraMedida'>[] };
export interface SaveRecipesArgs {
  readonly p_workspace_id: string;
  readonly p_changes: {
    readonly recipes: readonly {
      readonly kind: DeQue;
      readonly of: string;
      readonly supplies: readonly { readonly supply_id: string; readonly quantity: string | null; readonly unit: Unidad | null }[];
    }[];
  };
}
export function saveRecipesArgs(kitchenId: string, recetas: readonly RecetaNueva[]): SaveRecipesArgs {
  return {
    p_workspace_id: kitchenId,
    p_changes: {
      recipes: recetas.map((r) => ({
        kind: r.de,
        of: r.id,
        supplies: r.lleva.map((l) => ({ supply_id: l.insumo, quantity: l.cantidad === null ? null : String(Math.round(l.cantidad * 1000) / 1000), unit: l.cantidad === null ? null : l.unidad })),
      })),
    },
  };
}

// ---- what is answered ----

const UNIDADES: readonly Unidad[] = ['kg', 'g', 'l', 'ml', 'pza'];

class NoSeLee extends Error {}
function exige(bien: boolean): asserts bien {
  if (!bien) throw new NoSeLee();
}
function objeto(v: unknown): Record<string, unknown> {
  exige(typeof v === 'object' && v !== null && !Array.isArray(v));
  return v as Record<string, unknown>;
}
function lista(v: unknown): readonly unknown[] {
  exige(Array.isArray(v));
  return v;
}
function texto(v: unknown): string {
  exige(typeof v === 'string' && v !== '');
  return v;
}
function siono(v: unknown): boolean {
  exige(typeof v === 'boolean');
  return v;
}

export function recetasFrom(v: unknown): Recetas | undefined {
  try {
    const o = objeto(v);
    return {
      seOfrece: siono(o.offered),
      recetas: lista(o.recipes).map((r) => {
        const { kind, of, supplies } = objeto(r);
        const de = DE_QUE.find((x) => x === kind);
        exige(de !== undefined);
        return {
          de,
          id: texto(of),
          lleva: lista(supplies).map((s) => {
            const l = objeto(s);
            // ⚠️ Said as null when it is only named: without the key, a dish would look as if it took nothing.
            exige(l.quantity === null || (typeof l.quantity === 'string' && /^\d+(\.\d+)?$/.test(l.quantity)));
            const unidad = UNIDADES.find((u) => u === l.unit) ?? null;
            exige((l.quantity === null) === (unidad === null));
            return { insumo: texto(l.supply_id), cantidad: l.quantity === null ? null : Number(l.quantity), unidad, otraMedida: siono(l.other_measure) };
          }),
        };
      }),
    };
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

export const RECETAS_KEY = ['cocina', 'recetas'] as const;
export const recetasKey = (userId: string | null, kitchenId: string | null) => [...RECETAS_KEY, userId, kitchenId] as const;
