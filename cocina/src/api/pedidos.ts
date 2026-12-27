// ============================================================================
// HER ORDERS — A CONTRACT WITH POSTGRES. Card 137 of the board, on `0114`: what was asked for at
// her counter, by telephone or in an app, each with its lines, its total and how far along it is.
// ⚠️ An *apartado* is not one of them: it stays a reservation (`@/api/apartados`).
//
// ⚠️ A WORD THIS BUILD DOES NOT KNOW NEVER LOSES THE LIST: a new state reads as `otro` and is drawn
// with no button, a new channel keeps its own word, a new key is passed over. A field it needs and
// cannot read is the whole answer unread: never half a list, never a wrong amount.
// ⚠️ MONEY TRAVELS AS TEXT AND IS HELD IN CENTAVOS, never as a float.
// ⚠️ WERA'S SWITCH `pedidos` OFF stops one being taken, never one being read.
//
// ⚠️ THIS FILE IMPORTS NOTHING, so `docs/checks/137-orders-contract.sh` runs it as it is.
// ============================================================================

/** `0114`'s read: today's and every one still not delivered, or one day's alone — any member. */
export const KITCHEN_ORDERS = 'kitchen_orders';
/** `0114`'s how far along — any member; the later tap wins. */
export const SET_ORDER_STATE = 'set_order_state';

/** How far along an order is, in its order. */
export const ESTADOS_DE_PEDIDO = ['tomado', 'preparando', 'listo', 'entregado'] as const;
export type EstadoDePedido = (typeof ESTADOS_DE_PEDIDO)[number];
/** What is read: one of those, cancelled (card 136), or a state newer than this build. */
export type EstadoLeido = EstadoDePedido | 'cancelado' | 'otro';

export interface KitchenOrdersArgs {
  readonly p_workspace_id: string;
  /** Left out: today's, and what is still not delivered from before. */
  readonly p_day?: string;
}

export interface SetOrderStateArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_state: EstadoDePedido;
  /** When she tapped: a tap kept with no signal is judged by this, not by when it arrives. */
  readonly p_at: string;
}

// ---- an order as this app holds it ----

export interface EleccionDeRenglon {
  readonly grupo: string;
  readonly nombre: string;
  /** Centavos it added. */
  readonly extra: number;
}

export interface RenglonDePedido {
  readonly id: string;
  readonly nombre: string;
  readonly tamano: string | null;
  readonly cantidad: number;
  readonly nota: string | null;
  /** Centavos, its choices counted. */
  readonly total: number;
  /** Taken off the order, or changed for another (card 136): it stays in sight, and counts for nothing. */
  readonly cancelado: boolean;
  /** Another line took its place. */
  readonly cambiado: boolean;
  /** Why it was taken off, in her words. */
  readonly porque: string | null;
  readonly elecciones: readonly EleccionDeRenglon[];
}

export interface Pedido {
  readonly id: string;
  /** Her kitchen's day it was taken, `YYYY-MM-DD`. */
  readonly dia: string;
  /** What she calls it: `38`, or `B12` when it was taken with no signal. */
  readonly folio: string;
  /** The database's word: `mostrador`, `telefono`, `mesa`, `web`, `uber_eats`, `rappi`, `didi`, or a newer one. */
  readonly canal: string;
  /** `aqui`, `llevar`, `domicilio`, or a newer one. */
  readonly comer: string;
  /** Whose it is, or its table. */
  readonly nombre: string | null;
  readonly nota: string | null;
  readonly estado: EstadoLeido;
  readonly paraLas: Date | null;
  readonly tomadoEn: Date;
  readonly listoEn: Date | null;
  readonly entregadoEn: Date | null;
  readonly tomadoPor: string | null;
  readonly canceladoEn: Date | null;
  readonly canceladoPor: string | null;
  /** Why it was cancelled, in her words. */
  readonly porque: string | null;
  /** Centavos. */
  readonly total: number;
  readonly renglones: readonly RenglonDePedido[];
}

export interface Pedidos {
  readonly seOfrecen: boolean;
  /** Her kitchen's day when this was read. */
  readonly hoy: string;
  readonly pedidos: readonly Pedido[];
}

export function kitchenOrdersArgs(kitchenId: string, dia: string | null): KitchenOrdersArgs {
  return dia === null ? { p_workspace_id: kitchenId } : { p_workspace_id: kitchenId, p_day: dia };
}

export function setOrderStateArgs(kitchenId: string, pedido: string, estado: EstadoDePedido, cuando: Date): SetOrderStateArgs {
  return { p_workspace_id: kitchenId, p_order_id: pedido, p_state: estado, p_at: cuando.toISOString() };
}

// ---- the answer read ----

/** Thrown inside the reader alone. */
class NoSeLee extends Error {}
function exige(cierto: boolean): asserts cierto {
  if (!cierto) throw new NoSeLee();
}
function objeto(v: unknown): Readonly<Record<string, unknown>> {
  exige(typeof v === 'object' && v !== null && !Array.isArray(v));
  return v as Readonly<Record<string, unknown>>;
}
function lista(v: unknown): readonly unknown[] {
  exige(Array.isArray(v));
  return v;
}
function texto(v: unknown): string {
  exige(typeof v === 'string');
  return v;
}
function dia(v: unknown): string {
  exige(typeof v === 'string' && /^\d{4}-(0[1-9]|1[0-2])-\d{2}$/.test(v));
  return v;
}
function dinero(v: unknown): number {
  const partes = typeof v === 'string' ? /^(\d+)\.(\d{2})$/.exec(v) : null;
  exige(partes !== null);
  return Number(partes[1]) * 100 + Number(partes[2]);
}
function momento(v: unknown): Date {
  const at = new Date(texto(v));
  exige(!Number.isNaN(at.getTime()));
  return at;
}
function oNada<T>(v: unknown, lee: (v: unknown) => T): T | null {
  return v === null ? null : lee(v);
}
const dicho = (v: unknown): string | null => (typeof v === 'string' && v !== '' ? v : null);
function leido<T>(lee: () => T): T | undefined {
  try {
    return lee();
  } catch (e) {
    if (e instanceof NoSeLee) return undefined;
    throw e;
  }
}

function estadoDe(v: unknown): EstadoLeido {
  const dicho = texto(v);
  if (dicho === 'cancelado') return dicho;
  return ESTADOS_DE_PEDIDO.find((e) => e === dicho) ?? 'otro';
}

function renglon(v: unknown): RenglonDePedido {
  const l = objeto(v);
  exige(typeof l.quantity === 'number');
  return {
    id: texto(l.id),
    nombre: texto(l.name),
    tamano: oNada(l.size, texto),
    cantidad: l.quantity,
    nota: oNada(l.note, texto),
    total: dinero(l.total),
    // ⚠️ Card 136's, and what is said of a line, never what it needs: one it cannot read is not cancelled.
    cancelado: typeof l.cancelled_at === 'string',
    cambiado: typeof l.replaced_by === 'string',
    porque: dicho(l.cancel_reason),
    elecciones: lista(l.choices).map((w) => {
      const c = objeto(w);
      return { grupo: texto(c.group), nombre: texto(c.name), extra: dinero(c.extra_price) };
    }),
  };
}

function pedido(v: unknown): Pedido {
  const o = objeto(v);
  return {
    id: texto(o.id),
    dia: dia(o.day),
    folio: texto(o.folio),
    canal: texto(o.channel),
    comer: texto(o.eat),
    nombre: oNada(o.label, texto),
    nota: oNada(o.note, texto),
    estado: estadoDe(o.state),
    paraLas: oNada(o.due_at, momento),
    tomadoEn: momento(o.taken_at),
    listoEn: oNada(o.ready_at, momento),
    entregadoEn: oNada(o.delivered_at, momento),
    tomadoPor: oNada(o.taken_by, texto),
    canceladoEn: typeof o.cancelled_at === 'string' ? momento(o.cancelled_at) : null,
    canceladoPor: dicho(o.cancelled_by),
    porque: dicho(o.cancel_reason),
    total: dinero(o.total),
    renglones: lista(o.lines).map(renglon),
  };
}

/** One order, as `set_order_state` answers it, or `undefined` for one this build cannot read. */
export function pedidoFrom(data: unknown): Pedido | undefined {
  return leido(() => pedido(data));
}

/** A day's orders, oldest first, or `undefined` for an answer this build cannot read. */
export function pedidosFrom(data: unknown): Pedidos | undefined {
  return leido(() => {
    const m = objeto(data);
    exige(typeof m.offered === 'boolean');
    return { seOfrecen: m.offered, hoy: dia(m.today), pedidos: lista(m.orders).map(pedido) };
  });
}

/** Today's orders are cached and kept on the phone under this. */
export const PEDIDOS_KEY = ['cocina', 'pedidos'] as const;
/** Another day's: read when she asks for it, never kept on the phone. */
export const PEDIDOS_DE_UN_DIA_KEY = ['cocina', 'pedidos-de-un-dia'] as const;

/** Cached under the login and the kitchen, Cocina's rule; `dia` `null` is today's. */
export function pedidosKey(userId: string | null, kitchenId: string | null, dia: string | null = null): readonly unknown[] {
  return dia === null ? [...PEDIDOS_KEY, userId ?? '', kitchenId ?? ''] : [...PEDIDOS_DE_UN_DIA_KEY, userId ?? '', kitchenId ?? '', dia];
}
