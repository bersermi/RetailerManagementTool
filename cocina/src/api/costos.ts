import type { Unidad } from '@/api/insumos';

// ============================================================================
// WHAT A DISH COSTS AND WHAT IT LEAVES — A CONTRACT WITH POSTGRES. Card 185 of the board, on `0143`: what was last paid for each
// supply, and what was sold between two days beside what its supplies cost.
//
// ⚠️ ONLY WHOEVER MAY SEE THE NUMBERS READS THEM: anybody else is refused (`NO_VE_LOS_NUMEROS`), and her screens say nothing of it.
// ⚠️ A COST THAT IS NOT WHOLE IS `null`, never what is known of it: `faltan` says which supplies have no price.
// ⚠️ `aparte` are those a recipe only names, with no quantity: they are never in the cost, and that is always said.
//
// ⚠️ THIS FILE IMPORTS NOTHING BUT TYPES, so `docs/checks/185-costs-contract.sh` runs it as it is.
// ============================================================================

/** `0143`'s two. */
export const SUPPLY_PRICES = 'supply_prices';
export const KITCHEN_MARGIN = 'kitchen_margin';

/** Refused: she may not see the numbers. */
export const NO_VE_LOS_NUMEROS = '42501';

/** As it was last bought. */
export interface Precio {
  readonly insumo: string;
  /** Centavos, tax in, for all of `cantidad`. */
  readonly pagado: number;
  readonly cantidad: number;
  readonly unidad: Unidad;
}
export interface Precios {
  readonly seOfrece: boolean;
  readonly precios: readonly Precio[];
}

/** One dish, of one size, between two days. */
export interface LoQueDejo {
  readonly platillo: string | null;
  readonly tamano: string | null;
  readonly nombre: string;
  readonly deTamano: string | null;
  readonly cuantos: number;
  /** Centavos: its share of what its orders came to, with the discounts off. */
  readonly vendido: number;
  /** `null`: not known whole. */
  readonly costo: number | null;
  /** Some of them were sold with nothing written of what they take. */
  readonly sinEscribir: boolean;
  readonly faltan: readonly string[];
  readonly aparte: readonly string[];
}
/** ⚠️ `entero` false: it cost that at least. */
export interface LoPerdido {
  readonly costo: number;
  readonly entero: boolean;
}
export interface Margen {
  readonly seOfrece: boolean;
  readonly vendido: number;
  /** Of what has its whole cost: for how much it was sold, and what it cost. */
  readonly conocido: { readonly vendido: number; readonly costo: number };
  /** What sold for most first. */
  readonly platillos: readonly LoQueDejo[];
  /** Taken off or cancelled once it was made. */
  readonly cancelado: LoPerdido;
  readonly tirado: LoPerdido;
}

// ---- what is asked ----

export interface SupplyPricesArgs {
  readonly p_workspace_id: string;
}
export const supplyPricesArgs = (kitchenId: string): SupplyPricesArgs => ({ p_workspace_id: kitchenId });

export interface KitchenMarginArgs {
  readonly p_workspace_id: string;
  readonly p_from: string;
  readonly p_to: string;
  /** `0146`. */
  readonly p_location_id?: string;
}
/** Both days counted, a month at most. */
export const kitchenMarginArgs = (kitchenId: string, desde: string, hasta: string, lugar: string | null): KitchenMarginArgs => ({
  p_workspace_id: kitchenId,
  p_from: desde,
  p_to: hasta,
  ...(lugar === null ? null : { p_location_id: lugar }),
});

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
/** Centavos, from what the database writes with two decimals. */
function dinero(v: unknown): number {
  const partes = typeof v === 'string' ? /^(\d+)\.(\d{2})$/.exec(v) : null;
  exige(partes !== null);
  return Number(partes[1]) * 100 + Number(partes[2]);
}
function cantidad(v: unknown): number {
  exige(typeof v === 'string' && /^\d+(\.\d+)?$/.test(v));
  return Number(v);
}
/** ⚠️ A key left out is an answer this build cannot read: a cost not said must never look like one that is not known. */
function siLoDice<T>(v: unknown, lee: (v: unknown) => T): T | null {
  exige(v !== undefined);
  return v === null ? null : lee(v);
}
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

function precio(v: unknown): Precio {
  const p = objeto(v);
  const cuanto = cantidad(p.quantity);
  exige(cuanto > 0);
  return { insumo: texto(p.supply_id), pagado: dinero(p.paid), cantidad: cuanto, unidad: unidad(p.unit) };
}
export const preciosFrom = (v: unknown): Precios | undefined =>
  leido(() => {
    const o = objeto(v);
    return { seOfrece: siono(o.offered), precios: lista(o.prices).map(precio) };
  });

function platillo(v: unknown): LoQueDejo {
  const d = objeto(v);
  return {
    platillo: siLoDice(d.dish_id, texto),
    tamano: siLoDice(d.size_id, texto),
    nombre: texto(d.name),
    deTamano: siLoDice(d.size, texto),
    cuantos: cantidad(d.quantity),
    vendido: dinero(d.sold),
    costo: siLoDice(d.cost, dinero),
    sinEscribir: siono(d.unwritten),
    faltan: lista(d.lacks).map(texto),
    aparte: lista(d.apart).map(texto),
  };
}
function perdido(v: unknown): LoPerdido {
  const p = objeto(v);
  return { costo: dinero(p.cost), entero: siono(p.whole) };
}
export const margenFrom = (v: unknown): Margen | undefined =>
  leido(() => {
    const o = objeto(v);
    const conocido = objeto(o.known);
    return {
      seOfrece: siono(o.offered),
      vendido: dinero(o.sold),
      conocido: { vendido: dinero(conocido.sold), costo: dinero(conocido.cost) },
      platillos: lista(o.dishes).map(platillo),
      cancelado: perdido(o.cancelled),
      tirado: perdido(o.thrown),
    };
  });

/** Its reads. ⚠️ Never kept on the phone. */
export const COSTOS_KEY = ['cocina', 'costos'] as const;
export const preciosKey = (userId: string | null, kitchenId: string | null) => [...COSTOS_KEY, 'precios', userId, kitchenId] as const;
export const margenKey = (userId: string | null, kitchenId: string | null, desde: string, hasta: string, lugar: string | null) => [...COSTOS_KEY, 'margen', userId, kitchenId, desde, hasta, lugar] as const;
