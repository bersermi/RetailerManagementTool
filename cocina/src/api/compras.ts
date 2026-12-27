import type { Unidad } from '@/api/insumos';

// ============================================================================
// WHAT SHE BUYS — A CONTRACT WITH POSTGRES. Card 185 of the board, on `0141`: what was bought, from whom, and what she paid.
//
// ⚠️ THE AMOUNTS MAY NOT BE THERE: they are told to whoever may see the numbers, and that day to who wrote them (`montos`).
// ⚠️ NOTHING IS MADE UP: with one thing unpriced and no total written, the whole is not known (`total: null`).
// ⚠️ A SUPPLIER IS A NAME, never a phone.
// ⚠️ AS A MARK (`@/api/insumos`), it carries when she wrote it and when it is sent, both by the phone's clock.
//
// ⚠️ THIS FILE IMPORTS NOTHING BUT TYPES, so `docs/checks/185-purchases-contract.sh` runs it as it is.
// ============================================================================

/** `0141`'s four. */
export const KITCHEN_PURCHASES = 'kitchen_purchases';
export const SAVE_PURCHASE = 'save_purchase';
export const CANCEL_PURCHASE = 'cancel_purchase';
export const SAVE_SUPPLIER = 'save_supplier';

/** `save_supplier`: there is already one with that name. */
export const YA_HAY_PROVEEDOR = 'TD042';

/** The most things of a purchase, and the most characters of a name. */
export const RENGLONES_MAXIMO = 100;
export const PROVEEDOR_MAXIMO = 60;

export interface RenglonDeCompra {
  readonly id: string;
  /** `null`: something that is not on her list. */
  readonly insumo: string | null;
  readonly nombre: string;
  /** All of it, in `unidad`; both or neither. */
  readonly cantidad: number | null;
  readonly unidad: Unidad | null;
  /** How many boxes or bags it came in, when she said so. */
  readonly bultos: number | null;
  /** In centavos, for all of it; `null`: not said, or not told to her. */
  readonly pagado: number | null;
}

/** As she writes it. */
export interface CompraNueva {
  readonly id: string;
  readonly lugar: string;
  readonly proveedor: string | null;
  readonly renglones: readonly RenglonDeCompra[];
  /** What the ticket says, in centavos, if she wrote it. */
  readonly total: number | null;
  readonly iva: number | null;
}

export interface Compra extends CompraNueva {
  readonly en: Date;
  readonly quien: string | null;
  /** Whether its amounts are told to her. */
  readonly montos: boolean;
  readonly quitada: { readonly en: Date; readonly quien: string | null } | null;
  readonly sePuedeQuitar: boolean;
}

/** As the database says it to whoever is not told what was paid. */
export const sinMontos = <C extends Compra>(c: C): C => ({ ...c, montos: false, total: null, iva: null, renglones: c.renglones.map((r) => ({ ...r, pagado: null })), sePuedeQuitar: false });

export interface Proveedor {
  readonly id: string;
  readonly nombre: string;
}

export interface PaginaDeCompras {
  readonly seOfrece: boolean;
  /** Whether every purchase's amounts are told to her, not only her own. */
  readonly montos: boolean;
  /** Whether she changes the suppliers. */
  readonly cambia: boolean;
  readonly proveedores: readonly Proveedor[];
  readonly compras: readonly Compra[];
  /** ⚠️ The last one's moment as the database wrote it: a `Date` drops its microseconds, and would skip one. */
  readonly sigue: string | null;
}

// ---- what is asked ----

export interface KitchenPurchasesArgs {
  readonly p_workspace_id: string;
  readonly p_before: string | null;
  /** One of her places alone, when there are several. */
  readonly p_location_id: string | null;
}
export const kitchenPurchasesArgs = (kitchenId: string, antesDe: string | null, lugar: string | null = null): KitchenPurchasesArgs => ({ p_workspace_id: kitchenId, p_before: antesDe, p_location_id: lugar });

export interface SavePurchaseArgs {
  readonly p_workspace_id: string;
  readonly p_purchase: {
    readonly id: string;
    readonly location_id: string;
    readonly supplier?: string;
    readonly total?: string;
    readonly tax_shown?: string;
    readonly lines: readonly { readonly id: string; readonly supply_id: string | null; readonly name: string; readonly quantity?: string; readonly unit?: Unidad; readonly packs?: number; readonly paid?: string }[];
    readonly at: string;
    readonly sent: string;
  };
}
export function savePurchaseArgs(kitchenId: string, c: CompraNueva, cuando: Date, ahora: Date): SavePurchaseArgs {
  return {
    p_workspace_id: kitchenId,
    p_purchase: {
      id: c.id,
      location_id: c.lugar,
      ...(c.proveedor === null ? null : { supplier: c.proveedor }),
      ...(c.total === null ? null : { total: enPesos(c.total) }),
      ...(c.iva === null ? null : { tax_shown: enPesos(c.iva) }),
      lines: c.renglones.map((r) => ({
        id: r.id,
        supply_id: r.insumo,
        name: r.nombre,
        ...(r.cantidad === null || r.unidad === null ? null : { quantity: String(Math.round(r.cantidad * 1000) / 1000), unit: r.unidad, ...(r.bultos === null ? null : { packs: r.bultos }) }),
        ...(r.pagado === null ? null : { paid: enPesos(r.pagado) }),
      })),
      at: cuando.toISOString(),
      sent: ahora.toISOString(),
    },
  };
}

export interface CancelPurchaseArgs {
  readonly p_workspace_id: string;
  readonly p_purchase_id: string;
}
export const cancelPurchaseArgs = (kitchenId: string, compra: string): CancelPurchaseArgs => ({ p_workspace_id: kitchenId, p_purchase_id: compra });

export interface SaveSupplierArgs {
  readonly p_workspace_id: string;
  readonly p_supplier: { readonly id: string; readonly name: string; readonly away: boolean };
}
export const saveSupplierArgs = (kitchenId: string, p: Proveedor, guardado: boolean): SaveSupplierArgs => ({ p_workspace_id: kitchenId, p_supplier: { id: p.id, name: p.nombre, away: guardado } });

const enPesos = (centavos: number): string => `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;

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
function pesos(v: unknown): number {
  const partes = typeof v === 'string' ? /^(\d+)\.(\d{2})$/.exec(v) : null;
  exige(partes !== null);
  return Number(partes[1]) * 100 + Number(partes[2]);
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

function compra(v: unknown): Compra {
  const c = objeto(v);
  const en = siLoDice(c.cancelled_at, momento);
  return {
    id: texto(c.id),
    lugar: texto(c.location_id),
    en: momento(c.at),
    proveedor: siLoDice(c.supplier, texto),
    quien: siLoDice(c.by, texto),
    montos: 'total' in c,
    total: siLoDice(c.total, pesos),
    iva: siLoDice(c.tax_shown, pesos),
    quitada: en === null ? null : { en, quien: siLoDice(c.cancelled_by, texto) },
    sePuedeQuitar: siono(c.may_cancel),
    renglones: lista(c.lines).map((w) => {
      const l = objeto(w);
      return {
        id: texto(l.id),
        insumo: siLoDice(l.supply_id, texto),
        nombre: texto(l.name),
        cantidad: siLoDice(l.quantity, (q) => {
          exige(typeof q === 'string' && /^\d+(\.\d+)?$/.test(q));
          return Number(q);
        }),
        unidad: siLoDice(l.unit, unidad),
        bultos: siLoDice(l.packs, (n) => {
          exige(typeof n === 'number');
          return n;
        }),
        pagado: siLoDice(l.paid, pesos),
      };
    }),
  };
}
export const compraFrom = (v: unknown): Compra | undefined => leido(() => compra(v));

const proveedores = (v: unknown): readonly Proveedor[] =>
  lista(v).map((w) => {
    const p = objeto(w);
    return { id: texto(p.id), nombre: texto(p.name) };
  });
export const proveedoresFrom = (v: unknown): readonly Proveedor[] | undefined => leido(() => proveedores(v));

const POR_PAGINA = 30;
export function comprasFrom(v: unknown): PaginaDeCompras | undefined {
  return leido(() => {
    const o = objeto(v);
    const filas = lista(o.purchases);
    return {
      seOfrece: siono(o.offered),
      montos: siono(o.amounts),
      cambia: siono(o.changes),
      proveedores: proveedores(o.suppliers),
      compras: filas.map(compra),
      sigue: filas.length < POR_PAGINA ? null : texto(objeto(filas[filas.length - 1]).at),
    };
  });
}

// ---- what waits on the phone, or was left half written, read back ----

const entero = (v: unknown): number => {
  exige(typeof v === 'number' && Number.isSafeInteger(v) && v >= 0);
  return v;
};
export const compraNuevaOf = (v: unknown): CompraNueva | null =>
  leido((): CompraNueva => {
    const c = objeto(v);
    return {
      id: texto(c.id),
      lugar: texto(c.lugar),
      proveedor: siLoDice(c.proveedor, texto),
      total: siLoDice(c.total, entero),
      iva: siLoDice(c.iva, entero),
      renglones: lista(c.renglones).map((w) => {
        const r = objeto(w);
        const cantidad = siLoDice(r.cantidad, (n) => {
          exige(typeof n === 'number' && Number.isFinite(n) && n > 0);
          return n;
        });
        const suUnidad = siLoDice(r.unidad, unidad);
        exige((cantidad === null) === (suUnidad === null));
        return { id: texto(r.id), insumo: siLoDice(r.insumo, texto), nombre: texto(r.nombre), cantidad, unidad: suUnidad, bultos: siLoDice(r.bultos, entero), pagado: siLoDice(r.pagado, entero) };
      }),
    };
  }) ?? null;

/** Its read. ⚠️ Never kept on the phone: it says what she pays, and to whom. */
export const COMPRAS_KEY = ['cocina', 'compras'] as const;
export const comprasKey = (userId: string | null, kitchenId: string | null, lugar: string | null = null) => [...COMPRAS_KEY, userId, kitchenId, lugar] as const;
/** The reads that hold what is of that place: its own, and the one of a kitchen with a single place. */
export const comprasDe = (userId: string | null, kitchenId: string | null, lugar: string) => [comprasKey(userId, kitchenId), comprasKey(userId, kitchenId, lugar)];
