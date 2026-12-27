import type { Unidad } from '@/api/insumos';

// ============================================================================
// WHAT SHE THROWS AWAY — A CONTRACT WITH POSTGRES. Card 185 of the board, on `0142`: a supply or a dish of hers, how much, and why.
//
// ⚠️ WHO DOES NOT RUN THE KITCHEN IS ANSWERED HER OWN OF TODAY (`todo: false`), and nobody else's.
// ⚠️ HOW MUCH OF A SUPPLY MAY BE UNSAID; of a dish it is how many.
// ⚠️ AS A MARK (`@/api/insumos`), it carries when she said it and when it is sent, both by the phone's clock.
//
// ⚠️ THIS FILE IMPORTS NOTHING BUT TYPES, so `docs/checks/185-waste-contract.sh` runs it as it is.
// ============================================================================

/** `0142`'s three. */
export const KITCHEN_WASTE = 'kitchen_waste';
export const SAVE_WASTE = 'save_waste';
export const CANCEL_WASTE = 'cancel_waste';

export const PORQUES = ['echado_a_perder', 'sobro', 'accidente', 'otro'] as const;
export type Porque = (typeof PORQUES)[number];
/** The most of a dish at once. */
export const PIEZAS_MAXIMO = 999;

/** As she says it: `insumo` or `platillo`, never both. */
export interface MermaNueva {
  readonly id: string;
  readonly lugar: string;
  readonly insumo: string | null;
  readonly platillo: string | null;
  readonly tamano: string | null;
  /** As it is called, with its size. */
  readonly nombre: string;
  /** Of a supply, in `unidad`, both or neither; of a dish, how many. */
  readonly cantidad: number | null;
  readonly unidad: Unidad | null;
  readonly porque: Porque;
}

export interface Merma extends MermaNueva {
  readonly en: Date;
  readonly quien: string | null;
  /** Whether it was taken off what there is. */
  readonly desconto: boolean;
  readonly quitada: { readonly en: Date; readonly quien: string | null } | null;
  readonly sePuedeQuitar: boolean;
}

export interface PaginaDeMerma {
  readonly seOfrece: boolean;
  /** Whether she reads everybody's. */
  readonly todo: boolean;
  readonly merma: readonly Merma[];
  /** ⚠️ The last one's moment as the database wrote it: a `Date` drops its microseconds, and would skip one. */
  readonly sigue: string | null;
}

// ---- what is asked ----

export interface KitchenWasteArgs {
  readonly p_workspace_id: string;
  readonly p_before: string | null;
  /** One of her places alone, when there are several. */
  readonly p_location_id: string | null;
}
export const kitchenWasteArgs = (kitchenId: string, antesDe: string | null, lugar: string | null = null): KitchenWasteArgs => ({ p_workspace_id: kitchenId, p_before: antesDe, p_location_id: lugar });

export interface SaveWasteArgs {
  readonly p_workspace_id: string;
  readonly p_waste: {
    readonly id: string;
    readonly location_id: string;
    readonly supply_id?: string;
    readonly dish_id?: string;
    readonly size_id?: string;
    readonly name: string;
    readonly quantity?: string;
    readonly unit?: Unidad;
    readonly reason: Porque;
    readonly at: string;
    readonly sent: string;
  };
}
export function saveWasteArgs(kitchenId: string, m: MermaNueva, cuando: Date, ahora: Date): SaveWasteArgs {
  return {
    p_workspace_id: kitchenId,
    p_waste: {
      id: m.id,
      location_id: m.lugar,
      ...(m.insumo === null ? null : { supply_id: m.insumo }),
      ...(m.platillo === null ? null : { dish_id: m.platillo }),
      ...(m.tamano === null ? null : { size_id: m.tamano }),
      name: m.nombre,
      ...(m.cantidad === null ? null : { quantity: String(Math.round(m.cantidad * 1000) / 1000) }),
      ...(m.unidad === null ? null : { unit: m.unidad }),
      reason: m.porque,
      at: cuando.toISOString(),
      sent: ahora.toISOString(),
    },
  };
}

export interface CancelWasteArgs {
  readonly p_workspace_id: string;
  readonly p_waste_id: string;
}
export const cancelWasteArgs = (kitchenId: string, merma: string): CancelWasteArgs => ({ p_workspace_id: kitchenId, p_waste_id: merma });

// ---- what is answered ----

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
function momento(v: unknown): Date {
  const at = new Date(texto(v));
  exige(!Number.isNaN(at.getTime()));
  return at;
}
const siLoDice = <T>(v: unknown, lee: (v: unknown) => T): T | null => (v === undefined || v === null ? null : lee(v));
const UNIDADES: readonly Unidad[] = ['kg', 'g', 'l', 'ml', 'pza'];
function unidad(v: unknown): Unidad {
  const una = UNIDADES.find((u) => u === v);
  exige(una !== undefined);
  return una;
}
function leido<T>(lee: () => T): T | undefined {
  try {
    return lee();
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

function porque(v: unknown): Porque {
  const uno = PORQUES.find((p) => p === v);
  exige(uno !== undefined);
  return uno;
}

function merma(v: unknown): Merma {
  const m = objeto(v);
  const en = siLoDice(m.cancelled_at, momento);
  const insumo = siLoDice(m.supply_id, texto);
  const platillo = siLoDice(m.dish_id, texto);
  exige((insumo === null) !== (platillo === null));
  return {
    id: texto(m.id),
    lugar: texto(m.location_id),
    insumo,
    platillo,
    tamano: siLoDice(m.size_id, texto),
    nombre: texto(m.name),
    cantidad: siLoDice(m.quantity, (q) => {
      exige(typeof q === 'string' && /^\d+(\.\d+)?$/.test(q));
      return Number(q);
    }),
    unidad: siLoDice(m.unit, unidad),
    porque: porque(m.reason),
    en: momento(m.at),
    quien: siLoDice(m.by, texto),
    desconto: siono(m.took),
    quitada: en === null ? null : { en, quien: siLoDice(m.cancelled_by, texto) },
    sePuedeQuitar: siono(m.may_cancel),
  };
}
export const unaMermaFrom = (v: unknown): Merma | undefined => leido(() => merma(v));

const POR_PAGINA = 30;
export function mermaFrom(v: unknown): PaginaDeMerma | undefined {
  return leido(() => {
    const o = objeto(v);
    const filas = lista(o.waste);
    return { seOfrece: siono(o.offered), todo: siono(o.all), merma: filas.map(merma), sigue: filas.length < POR_PAGINA ? null : texto(objeto(filas[filas.length - 1]).at) };
  });
}

// ---- what waits on the phone, read back ----

export const mermaNuevaOf = (v: unknown): MermaNueva | null =>
  leido((): MermaNueva => {
    const m = objeto(v);
    const insumo = siLoDice(m.insumo, texto);
    const platillo = siLoDice(m.platillo, texto);
    const cantidad = siLoDice(m.cantidad, (n) => {
      exige(typeof n === 'number' && Number.isFinite(n) && n > 0);
      return n;
    });
    const suUnidad = siLoDice(m.unidad, unidad);
    exige((insumo === null) !== (platillo === null));
    exige(insumo === null ? cantidad !== null && suUnidad === null : (cantidad === null) === (suUnidad === null));
    return { id: texto(m.id), lugar: texto(m.lugar), insumo, platillo, tamano: siLoDice(m.tamano, texto), nombre: texto(m.nombre), cantidad, unidad: suUnidad, porque: porque(m.porque) };
  }) ?? null;

/** Its read. ⚠️ Never kept on the phone: it names who said each. */
export const MERMA_KEY = ['cocina', 'merma'] as const;
export const mermaKey = (userId: string | null, kitchenId: string | null, lugar: string | null = null) => [...MERMA_KEY, userId, kitchenId, lugar] as const;
/** The reads that hold what is of that place: its own, and the one of a kitchen with a single place. */
export const mermaDe = (userId: string | null, kitchenId: string | null, lugar: string) => [mermaKey(userId, kitchenId), mermaKey(userId, kitchenId, lugar)];
