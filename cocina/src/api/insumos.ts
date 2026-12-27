// ============================================================================
// HER SUPPLIES — A CONTRACT WITH POSTGRES. Cards 202 to 204 of the board, on `0131`: her list, once for all her places; what
// there is of each at a place (hay, poco, no hay), and, only of those she wants to count, how much.
//
// ⚠️ WHAT THERE IS IS THE DATABASE'S TO SAY, worked out from everything said of it on every phone.
// ⚠️ A MARK CARRIES WHEN SHE TAPPED AND WHEN IT IS SENT, both by the phone's clock: the database keeps its own moment less the
// time between them, so a phone hours wrong still falls in its place.
// ⚠️ QUANTITIES TRAVEL AS TEXT, in the supply's own unit, with three decimals at most.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/203-supplies-contract.sh` runs it as it is.
// ============================================================================

/** `0131`'s four. */
export const KITCHEN_SUPPLIES = 'kitchen_supplies';
export const SAVE_SUPPLIES = 'save_supplies';
export const MARK_SUPPLY = 'mark_supply';
export const SUPPLY_MARKS = 'supply_marks';

/** `save_supplies`: there is already one with that name. */
export const YA_HAY_UNO = 'TD042';

export const ESTADOS_DE_INSUMO = ['hay', 'poco', 'no_hay'] as const;
export type EstadoDeInsumo = (typeof ESTADOS_DE_INSUMO)[number];

export const UNIDADES = ['kg', 'g', 'l', 'ml', 'pza'] as const;
export type Unidad = (typeof UNIDADES)[number];

/** The most characters of a name, and the most supplies the list takes. */
export const NOMBRE_MAXIMO = 60;
export const INSUMOS_MAXIMO = 300;

/** What there is of one at a place. */
export interface EnLugar {
  readonly lugar: string;
  /** `null`: nobody has said anything of it. */
  readonly estado: EstadoDeInsumo | null;
  readonly en: Date | null;
  readonly quien: string | null;
  /** From how much there is little. This and the rest, only of one kept by quantity. */
  readonly minimo: number | null;
  /** `null` until it is counted, and when a count no longer says what there is. Never below 0. */
  readonly cantidad: number | null;
  /** What it adds up to, which may be below 0: something that came in was not written. */
  readonly real: number | null;
  readonly faltaContar: boolean;
  /** What there was by the last count, when that no longer says it. */
  readonly antes: number | null;
  /** What sales took since it was counted, and what was made and then cancelled. Off `cantidad` already. */
  readonly vendido: number | null;
  readonly cancelado: number | null;
}

/** What takes it: a dish, one of its sizes, or an option (`@/api/recetas`), by its id in her menu. */
export interface SeUsaEn {
  readonly de: 'platillo' | 'tamano' | 'opcion';
  readonly id: string;
}

export interface Insumo {
  readonly id: string;
  readonly nombre: string;
  readonly unidad: Unidad | null;
  readonly porCantidad: boolean;
  /** Off her list; what was said of it stays. */
  readonly guardado: boolean;
  readonly usadoEn: readonly SeUsaEn[];
  readonly lugares: readonly EnLugar[];
}

export interface Insumos {
  readonly seOfrece: boolean;
  /** Whether she changes the list; marking and counting are everybody's. */
  readonly cambia: boolean;
  /** Whether Wera offers writing what was bought (`@/api/compras`): here, so that it is known with no signal. */
  readonly compras: boolean;
  readonly insumos: readonly Insumo[];
}

// ---- what is asked ----

export interface KitchenSuppliesArgs {
  readonly p_workspace_id: string;
}
export const kitchenSuppliesArgs = (kitchenId: string): KitchenSuppliesArgs => ({ p_workspace_id: kitchenId });

/** One of her list, whole, as it is to be kept. */
export type InsumoNuevo = Pick<Insumo, 'id' | 'nombre' | 'unidad' | 'porCantidad' | 'guardado'>;
export interface MinimoNuevo {
  readonly insumo: string;
  readonly lugar: string;
  /** `null`: none. */
  readonly minimo: number | null;
}
export interface CambiosDeInsumos {
  readonly insumos: readonly InsumoNuevo[];
  readonly minimos: readonly MinimoNuevo[];
}
export interface SaveSuppliesArgs {
  readonly p_workspace_id: string;
  readonly p_changes: {
    readonly supplies: readonly { readonly id: string; readonly name: string; readonly unit: Unidad | null; readonly by_quantity: boolean; readonly away: boolean }[];
    readonly minimums: readonly { readonly supply_id: string; readonly location_id: string; readonly minimum: string | null }[];
  };
}
export function saveSuppliesArgs(kitchenId: string, c: CambiosDeInsumos): SaveSuppliesArgs {
  return {
    p_workspace_id: kitchenId,
    p_changes: {
      supplies: c.insumos.map((i) => ({ id: i.id, name: i.nombre, unit: i.unidad, by_quantity: i.porCantidad, away: i.guardado })),
      minimums: c.minimos.map((m) => ({ supply_id: m.insumo, location_id: m.lugar, minimum: m.minimo === null ? null : enTexto(m.minimo) })),
    },
  };
}

/** What she says of one: how it is, how much she counted, or what came in or went out. */
export type Dicho =
  | { readonly que: 'estado'; readonly estado: EstadoDeInsumo }
  | { readonly que: 'conteo' | 'entrada' | 'salida'; readonly cantidad: number; readonly unidad: Unidad; readonly porque: string | null };
export interface MarcaNueva {
  readonly id: string;
  readonly insumo: string;
  readonly lugar: string;
  readonly dicho: Dicho;
}
export interface MarkSupplyArgs {
  readonly p_workspace_id: string;
  readonly p_mark: {
    readonly id: string;
    readonly supply_id: string;
    readonly location_id: string;
    readonly kind: Dicho['que'];
    readonly state?: EstadoDeInsumo;
    readonly quantity?: string;
    readonly unit?: Unidad;
    readonly reason?: string;
    readonly at: string;
    readonly sent: string;
  };
}
export function markSupplyArgs(kitchenId: string, m: MarcaNueva, cuando: Date, ahora: Date): MarkSupplyArgs {
  const { dicho } = m;
  return {
    p_workspace_id: kitchenId,
    p_mark: {
      id: m.id,
      supply_id: m.insumo,
      location_id: m.lugar,
      kind: dicho.que,
      ...(dicho.que === 'estado' ? { state: dicho.estado } : { quantity: enTexto(dicho.cantidad), unit: dicho.unidad, ...(dicho.porque === null ? null : { reason: dicho.porque }) }),
      at: cuando.toISOString(),
      sent: ahora.toISOString(),
    },
  };
}

export interface SupplyMarksArgs {
  readonly p_workspace_id: string;
  readonly p_supply_id: string;
  readonly p_location_id: string;
  readonly p_before: string | null;
}
export const supplyMarksArgs = (kitchenId: string, insumo: string, lugar: string, antesDe: string | null): SupplyMarksArgs => ({
  p_workspace_id: kitchenId,
  p_supply_id: insumo,
  p_location_id: lugar,
  p_before: antesDe,
});

const enTexto = (n: number): string => String(Math.round(n * 1000) / 1000);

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
function cantidad(v: unknown): number {
  exige(typeof v === 'string' && /^-?\d+(\.\d+)?$/.test(v));
  return Number(v);
}
function unaDe<T extends string>(de: readonly T[], v: unknown): T {
  const una = de.find((x) => x === v);
  exige(una !== undefined);
  return una;
}
const siLoDice = <T>(v: unknown, lee: (v: unknown) => T): T | null => (v === undefined || v === null ? null : lee(v));
const dichoPor = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
function leido<T>(lee: () => T): T | undefined {
  try {
    return lee();
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

function insumo(v: unknown): Insumo {
  const i = objeto(v);
  const porCantidad = siono(i.by_quantity);
  return {
    id: texto(i.id),
    nombre: texto(i.name),
    unidad: siLoDice(i.unit, (u) => unaDe(UNIDADES, u)),
    porCantidad,
    guardado: siono(i.away),
    // A list kept on the phone from before recipes says nothing of it.
    usadoEn: lista(i.used_in ?? []).map((w) => {
      const u = objeto(w);
      return { de: unaDe(['platillo', 'tamano', 'opcion'] as const, u.kind), id: texto(u.of) };
    }),
    lugares: lista(i.places).map((w) => {
      const p = objeto(w);
      return {
        lugar: texto(p.location_id),
        estado: siLoDice(p.state, (e) => unaDe(ESTADOS_DE_INSUMO, e)),
        en: siLoDice(p.at, momento),
        quien: dichoPor(p.by),
        minimo: siLoDice(p.minimum, cantidad),
        cantidad: siLoDice(p.quantity, cantidad),
        real: siLoDice(p.real, cantidad),
        // ⚠️ Said of every one kept by quantity: without it, nobody would be told that it needs counting.
        faltaContar: porCantidad ? siono(p.needs_count) : false,
        antes: siLoDice(p.before, cantidad),
        vendido: siLoDice(p.sold, cantidad),
        cancelado: siLoDice(p.wasted, cantidad),
      };
    }),
  };
}

export const insumoFrom = (v: unknown): Insumo | undefined => leido(() => insumo(v));

export function insumosFrom(v: unknown): Insumos | undefined {
  return leido(() => {
    const o = objeto(v);
    return { seOfrece: siono(o.offered), cambia: siono(o.changes), compras: o.buys === true, insumos: lista(o.supplies).map(insumo) };
  });
}

/** One thing said of a supply. */
export interface Anotado {
  readonly id: string;
  readonly que: Dicho['que'];
  readonly estado: EstadoDeInsumo | null;
  readonly cantidad: number | null;
  readonly unidad: Unidad | null;
  /** Of a count: what there should have been. */
  readonly debia: number | null;
  /** Of a count: what sales had taken since the one before, and what was made and then cancelled. */
  readonly vendido: number | null;
  readonly cancelado: number | null;
  readonly porque: string | null;
  readonly en: Date;
  readonly quien: string | null;
}
export interface PaginaDeAnotado {
  readonly anotado: readonly Anotado[];
  /** ⚠️ The last one's moment as the database wrote it: a `Date` drops its microseconds, and would skip one. */
  readonly sigue: string | null;
}
const POR_PAGINA = 30;

export function anotadoFrom(v: unknown): PaginaDeAnotado | undefined {
  return leido(() => {
    const filas = lista(v).map(objeto);
    return {
      anotado: filas.map((k) => ({
        id: texto(k.id),
        que: unaDe(['estado', 'conteo', 'entrada', 'salida'] as const, k.kind),
        estado: siLoDice(k.state, (e) => unaDe(ESTADOS_DE_INSUMO, e)),
        cantidad: siLoDice(k.quantity, cantidad),
        unidad: siLoDice(k.unit, (u) => unaDe(UNIDADES, u)),
        debia: siLoDice(k.expected, cantidad),
        vendido: siLoDice(k.sold, cantidad),
        cancelado: siLoDice(k.wasted, cantidad),
        porque: dichoPor(k.reason),
        en: momento(k.at),
        quien: dichoPor(k.by),
      })),
      sigue: filas.length < POR_PAGINA ? null : texto(filas[filas.length - 1]!.at),
    };
  });
}

// ---- what waits on the phone, read back ----

export const marcaNuevaOf = (v: unknown): MarcaNueva | null =>
  leido((): MarcaNueva => {
    const m = objeto(v);
    const d = objeto(m.dicho);
    const que = unaDe(['estado', 'conteo', 'entrada', 'salida'] as const, d.que);
    const base = { id: texto(m.id), insumo: texto(m.insumo), lugar: texto(m.lugar) };
    if (que === 'estado') return { ...base, dicho: { que, estado: unaDe(ESTADOS_DE_INSUMO, d.estado) } };
    exige(typeof d.cantidad === 'number' && Number.isFinite(d.cantidad) && d.cantidad >= 0);
    return { ...base, dicho: { que, cantidad: d.cantidad, unidad: unaDe(UNIDADES, d.unidad), porque: dichoPor(d.porque) } };
  }) ?? null;

/** Its reads. */
export const INSUMOS_KEY = ['cocina', 'insumos'] as const;
export const insumosKey = (userId: string | null, kitchenId: string | null) => [...INSUMOS_KEY, userId, kitchenId] as const;
/** ⚠️ Not under the one above: who said what is read each time and never kept on the phone. */
export const ANOTADO_KEY = ['cocina', 'anotado-de-insumo'] as const;
export const anotadoKey = (userId: string | null, kitchenId: string | null, insumoId: string, lugar: string) => [...ANOTADO_KEY, userId, kitchenId, insumoId, lugar] as const;
