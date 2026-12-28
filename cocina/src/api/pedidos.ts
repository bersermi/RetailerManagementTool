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

/** `0114`'s read: today's and every one still not delivered, or one day's alone — whose post works with them (`0151`). */
export const KITCHEN_ORDERS = 'kitchen_orders';
/** `0118`'s: every order not squared, of any day — whose post works with them (`0151`). */
export const KITCHEN_ORDERS_OWED = 'kitchen_orders_owed';
/** `0114`'s how far along — any member; the later tap wins. */
export const SET_ORDER_STATE = 'set_order_state';

/** `0114`'s order taken — any member; the same id again answers the order as it stands. */
export const TAKE_ORDER = 'take_order';
/** `0117`'s charge — any member; the same ids again charge nothing. */
export const PAY_ORDER = 'pay_order';
/** `0116`'s cancel, with its reason — any member; cancelled again, the first stands. */
export const CANCEL_ORDER = 'cancel_order';

/** `0116`'s change: lines added, lines taken off — any member. */
export const CHANGE_ORDER = 'change_order';
/** `0117`'s: money given back, and an amount off an order — any member. */
export const REFUND_PAYMENT = 'refund_payment';
export const DISCOUNT_ORDER = 'discount_order';
/** `0152`'s: what an order is charged for delivering it — any member; the latest counts. */
export const SET_ORDER_DELIVERY = 'set_order_delivery';

/** How it was paid. ⚠️ Never an account, a card's number nor a proof of transfer. */
export const METODOS = ['efectivo', 'tarjeta', 'transferencia'] as const;
/** The delivery apps an order comes from, in the database's words. */
export const APPS_DE_REPARTO = ['uber_eats', 'rappi', 'didi'] as const;
export type AppDeReparto = (typeof APPS_DE_REPARTO)[number];
/** The app of a delivery took the money: only an order of one is paid so. */
export const PLATAFORMA = 'plataforma';
export type Metodo = (typeof METODOS)[number] | typeof PLATAFORMA;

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
  /** Hers, or `null` once her menu no longer has it. */
  readonly opcion: string | null;
  readonly grupo: string;
  readonly nombre: string;
  /** Centavos it added. */
  readonly extra: number;
}

export interface RenglonDePedido {
  readonly id: string;
  /** The dish and its size, or `null`: it was never on her menu, or is no longer. */
  readonly platillo: string | null;
  readonly tamanoId: string | null;
  readonly nombre: string;
  readonly tamano: string | null;
  /** Centavos of one, its choices apart. */
  readonly precio: number;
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
  /** It counts for the order's promotion: settled when it was asked for (`0127`). */
  readonly enPromo?: boolean;
  /** How many of them its payments say they cover (`0134`): a note, never what is owed. Absent from an answer older than it. */
  readonly cubiertos?: number;
}

/** The one promotion of an order, and what it takes off now (`@/api/promos`). Centavos. */
export interface PromoDePedido {
  readonly id: string;
  readonly nombre: string;
  /** `null`: a kind newer than this build. What it takes off is the database's then. */
  readonly regla: Regla | null;
  readonly quita: number;
}

/** What it takes off by itself: `@/api/promos`' rule, written here too because this file imports nothing. */
export interface Regla {
  readonly tipo: '2x1' | '3x2' | 'porciento' | 'pesos';
  readonly valor: number | null;
}

/** What an order is charged for delivering it. ⚠️ `null` is still to be said, `0` is for nothing. */
export interface EnvioDePedido {
  /** Centavos. */
  readonly costo: number | null;
  /** The neighbourhood or the distance she chose. ⚠️ For her team alone: never on a ticket nor anything she sends. */
  readonly zona: string | null;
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
  /** Centavos still owed; below 0, to give back. `null` when the database does not say. */
  readonly debe: number | null;
  readonly pagos: readonly PagoDePedido[];
  readonly descuentos: readonly DescuentoDePedido[];
  readonly promo?: PromoDePedido | null;
  /** ⚠️ Counted in `total`, never in what its dishes come to (`0152`). `null`: nobody has said one. */
  readonly envio?: EnvioDePedido | null;
  /** The people of a table it hangs from (`0134`); a database before it does not say. */
  readonly sentada?: string | null;
  /** The names of its tables, theirs even once they left (`0152`). */
  readonly mesas?: readonly string[];
  /** Which of her places it is of (card 226). */
  readonly lugar?: string;
  readonly renglones: readonly RenglonDePedido[];
}

/** One payment of it, or one given back. Centavos. */
export interface PagoDePedido {
  readonly id: string;
  /** The payment this one gives back, or `null`: it is a payment. */
  readonly devuelve: string | null;
  /** The database's word: one of `METODOS`, `plataforma`, or a newer one. */
  readonly metodo: string;
  readonly monto: number;
  readonly propina: number;
  readonly recibido: number | null;
}

/** An amount off it. Centavos. */
export interface DescuentoDePedido {
  readonly id: string;
  readonly monto: number;
  readonly porque: string;
  /** Taken back: it counts for nothing. */
  readonly quitado: boolean;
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

// ---- an order as she takes it ----

/** One line of it. ⚠️ Its name and its prices are what she saw when she sold it: her menu may change, the order does not. */
export interface RenglonNuevo {
  readonly id: string;
  readonly platillo: string | null;
  readonly tamanoId: string | null;
  readonly nombre: string;
  readonly tamano: string | null;
  /** Centavos of one, its choices apart. */
  readonly precio: number;
  readonly cantidad: number;
  readonly nota: string | null;
  readonly elecciones: readonly (EleccionDeRenglon & { readonly opcion: string | null })[];
  /** ⚠️ Drawn by it alone: the database settles its own. */
  readonly enPromo?: boolean;
}

/** ⚠️ Plain values alone, its moments as text: it is written to the phone as it is, and sent from there. */
export interface PedidoNuevo {
  readonly id: string;
  /** Only one taken with no signal: this phone's letter and its count. `null`: the database gives it the next number. */
  readonly folio: string | null;
  readonly canal: string;
  readonly comer: string;
  readonly nombre: string | null;
  readonly nota: string | null;
  readonly paraLas: string | null;
  readonly en: string;
  readonly renglones: readonly RenglonNuevo[];
  /** The promotion on it, as it read when it was charged. */
  readonly promo?: { readonly id: string; readonly nombre: string; readonly regla: Regla };
  /** The table it is for (card 197). ⚠️ Its people go with it: it may arrive before the tap that seated them. */
  readonly mesa?: MesaDePedido;
  /** Which of her places it was taken at, when she has several (card 226): written there however late it arrives. */
  readonly lugar?: string;
  /** What it is charged for delivering it, as she saw it. */
  readonly envio?: EnvioNuevo;
}

export interface EnvioNuevo extends EnvioDePedido {
  readonly id: string;
}

export interface MesaDePedido {
  /** The sitting, `@/lib/sala`'s. */
  readonly sentada: string;
  readonly mesa: string | null;
  readonly desde: string;
}

export interface TakeOrderArgs {
  readonly p_workspace_id: string;
  readonly p_order: Readonly<Record<string, unknown>>;
}

const pesos = (centavos: number): string => `${Math.floor(centavos / 100)}.${String(centavos % 100).padStart(2, '0')}`;

/**
 * ⚠️ `even_if_out` ALWAYS: her phone already keeps her from choosing what it knows there is none of, and an order
 * the kitchen has said yes to is never refused afterwards for what another phone marked a moment before.
 */
export function takeOrderArgs(kitchenId: string, n: PedidoNuevo): TakeOrderArgs {
  return {
    p_workspace_id: kitchenId,
    p_order: {
      id: n.id,
      ...(n.lugar === undefined ? null : { location_id: n.lugar }),
      ...(n.folio === null ? null : { folio: n.folio }),
      channel: n.canal,
      eat: n.comer,
      label: n.nombre,
      note: n.nota,
      due_at: n.paraLas,
      taken_at: n.en,
      even_if_out: true,
      ...(n.promo === undefined ? null : { promo_id: n.promo.id }),
      ...(n.mesa === undefined ? null : { sitting: { id: n.mesa.sentada, table_id: n.mesa.mesa, opened_at: n.mesa.desde } }),
      ...(n.envio === undefined ? null : { delivery: envioDicho(n.envio, n.en) }),
      lines: n.renglones.map(lineaDe),
    },
  };
}

/** ⚠️ The one place where the area leaves the phone. */
const envioDicho = (e: EnvioNuevo, at: string) => ({ id: e.id, fee: e.costo === null ? null : pesos(e.costo), area: e.zona, at });

export interface SetOrderDeliveryArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_delivery: Readonly<Record<string, unknown>>;
}

export function setOrderDeliveryArgs(kitchenId: string, pedido: string, e: EnvioNuevo, cuando: Date): SetOrderDeliveryArgs {
  return { p_workspace_id: kitchenId, p_order_id: pedido, p_delivery: envioDicho(e, cuando.toISOString()) };
}

function lineaDe(r: RenglonNuevo) {
  return {
    id: r.id,
    dish_id: r.platillo,
    size_id: r.tamanoId,
    name: r.nombre,
    size: r.tamano,
    price: pesos(r.precio),
    quantity: r.cantidad,
    note: r.nota,
    choices: r.elecciones.map((e) => ({ option_id: e.opcion, group: e.grupo, name: e.nombre, extra_price: pesos(e.extra) })),
  };
}

const TIPOS_DE_REGLA = ['2x1', '3x2', 'porciento', 'pesos'] as const;

/** What an order already taken gains and loses. */
export interface CambioDePedido {
  readonly agrega: readonly RenglonNuevo[];
  /** `por`: the line added in its place, or `null`. */
  readonly quita: readonly { readonly id: string; readonly porque: string; readonly por: string | null }[];
}

export interface ChangeOrderArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_change: Readonly<Record<string, unknown>>;
}

/** ⚠️ `even_if_out` ALWAYS, as a sale's. */
export function changeOrderArgs(kitchenId: string, pedido: string, c: CambioDePedido, cuando: Date): ChangeOrderArgs {
  return {
    p_workspace_id: kitchenId,
    p_order_id: pedido,
    p_change: { add: c.agrega.map(lineaDe), cancel: c.quita.map((q) => ({ id: q.id, reason: q.porque, replaced_by: q.por })), at: cuando.toISOString(), even_if_out: true },
  };
}

/** Centavos off an order; `quita`, that one taken back. ⚠️ `promo`: its promotion, only ever taken off (`promo_on_order`). */
export interface DescuentoNuevo {
  readonly promo?: true;
  readonly id: string;
  readonly monto: number;
  readonly porque: string;
  readonly quita: boolean;
  /** Centavos already off by hand, as she saw it. ⚠️ With more there by then, another phone got there first and it is refused (`YA_LE_DESCONTARON`). */
  readonly visto?: number;
}
/** `0137`: more was already off that order than she saw. */
export const YA_LE_DESCONTARON = 'TD044';

export interface DiscountOrderArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_discount: Readonly<Record<string, unknown>>;
}

export function discountOrderArgs(kitchenId: string, pedido: string, d: DescuentoNuevo, cuando: Date): DiscountOrderArgs {
  const at = cuando.toISOString();
  return { p_workspace_id: kitchenId, p_order_id: pedido, p_discount: d.quita ? { id: d.id, cancel: true, at } : { id: d.id, amount: pesos(d.monto), reason: d.porque, at, ...(d.visto === undefined ? null : { seen: pesos(d.visto) }) } };
}

/** `0124`: which till the cash goes in or comes out of. Not said, it is the only one open. */
const aCaja = (caja: string | undefined): { p_till: string } | null => (caja === undefined ? null : { p_till: caja });

/** Money of one payment given back. Centavos. */
export interface DevolucionNueva {
  readonly id: string;
  /** The payment it gives back. */
  readonly pago: string;
  readonly metodo: Metodo;
  readonly monto: number;
  readonly propina: number;
  readonly porque: string;
}

export interface RefundPaymentArgs {
  readonly p_workspace_id: string;
  readonly p_payment_id: string;
  readonly p_refund: Readonly<Record<string, unknown>>;
  readonly p_till?: string;
}

export function refundPaymentArgs(kitchenId: string, d: DevolucionNueva, cuando: Date, caja?: string): RefundPaymentArgs {
  return {
    p_workspace_id: kitchenId,
    p_payment_id: d.pago,
    p_refund: { id: d.id, amount: pesos(d.monto), tip: pesos(d.propina), method: d.metodo, reason: d.porque, at: cuando.toISOString() },
    ...aCaja(caja),
  };
}

/** One payment as she takes it. Centavos. */
/** Some of a line, or all of it, that a payment says it covers. */
export interface LineaCubierta {
  readonly id: string;
  readonly cantidad: number;
}

export interface PagoNuevo {
  readonly id: string;
  readonly metodo: Metodo;
  readonly monto: number;
  readonly propina: number;
  /** The cash she was handed, when she said. */
  readonly recibido: number | null;
  /** What of the order it covers, when it was split by dish (card 198). */
  readonly lineas?: readonly LineaCubierta[];
}

export interface PayOrderArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_payments: readonly Readonly<Record<string, unknown>>[];
  readonly p_at: string;
  readonly p_till?: string;
}

export function payOrderArgs(kitchenId: string, pedido: string, pagos: readonly PagoNuevo[], cuando: Date, caja?: string): PayOrderArgs {
  return {
    p_workspace_id: kitchenId,
    p_order_id: pedido,
    p_payments: pagos.map((p) => ({
      id: p.id,
      method: p.metodo,
      amount: pesos(p.monto),
      tip: pesos(p.propina),
      tendered: p.recibido === null ? null : pesos(p.recibido),
      ...(p.lineas === undefined || p.lineas.length === 0 ? null : { lines: p.lineas.map((l) => ({ id: l.id, quantity: l.cantidad })) }),
    })),
    p_at: cuando.toISOString(),
    ...aCaja(caja),
  };
}

export interface CancelOrderArgs {
  readonly p_workspace_id: string;
  readonly p_order_id: string;
  readonly p_reason: string;
  readonly p_at: string;
}

export function cancelOrderArgs(kitchenId: string, pedido: string, porque: string, cuando: Date): CancelOrderArgs {
  return { p_workspace_id: kitchenId, p_order_id: pedido, p_reason: porque, p_at: cuando.toISOString() };
}

/** A figure kept on the phone, in centavos or in pieces. */
function entero(x: unknown): number {
  exige(typeof x === 'number' && Number.isInteger(x) && x >= 0);
  return x;
}

function metodoDe(x: unknown): Metodo {
  const metodo = ([...METODOS, PLATAFORMA] as const).find((m) => m === x);
  exige(metodo !== undefined);
  return metodo;
}

/** What waits on the phone about an order, read back; anything that is not whole is `null`. */
export function descuentoNuevoOf(v: unknown): DescuentoNuevo | null {
  return (
    leido(() => {
      const d = objeto(v);
      return { ...(d.promo === true ? { promo: true as const } : null), id: texto(d.id), monto: entero(d.monto), porque: texto(d.porque), quita: d.quita === true, ...(d.visto === undefined ? null : { visto: entero(d.visto) }) };
    }) ?? null
  );
}

const envioNuevo = (v: unknown): EnvioNuevo => {
  const e = objeto(v);
  return { id: texto(e.id), costo: oNada(e.costo, entero), zona: suelto(e.zona) };
};
export const envioNuevoOf = (v: unknown): EnvioNuevo | null => leido(() => envioNuevo(v)) ?? null;

export function devolucionNuevaOf(v: unknown): DevolucionNueva | null {
  return (
    leido(() => {
      const d = objeto(v);
      return { id: texto(d.id), pago: texto(d.pago), metodo: metodoDe(d.metodo), monto: entero(d.monto), propina: entero(d.propina), porque: texto(d.porque) };
    }) ?? null
  );
}

export function cambioDePedidoOf(v: unknown): CambioDePedido | null {
  return (
    leido(() => {
      const c = objeto(v);
      const quita = lista(c.quita).map((x) => {
        const q = objeto(x);
        return { id: texto(q.id), porque: texto(q.porque), por: suelto(q.por) };
      });
      return { agrega: lista(c.agrega).map(renglonNuevo), quita };
    }) ?? null
  );
}

/** ⚠️ A note: one that cannot be read is dropped, and the payment is kept. */
function lineasDe(v: unknown): readonly LineaCubierta[] | null {
  if (v === undefined) return null;
  return (
    leido(() =>
      lista(v).map((x) => {
        const l = objeto(x);
        return { id: texto(l.id), cantidad: entero(l.cantidad) };
      }),
    ) ?? null
  );
}

/** Payments still on the phone, read back; anything that is not whole is `null`. */
export function pagosNuevosOf(v: unknown): readonly PagoNuevo[] | null {
  return (
    leido(() => {
      const pagos = lista(v).map((x): PagoNuevo => {
        const p = objeto(x);
        const lineas = lineasDe(p.lineas);
        return { id: texto(p.id), metodo: metodoDe(p.metodo), monto: entero(p.monto), propina: entero(p.propina), recibido: oNada(p.recibido, entero), ...(lineas === null ? null : { lineas }) };
      });
      exige(pagos.length > 0);
      return pagos;
    }) ?? null
  );
}

/** One line's centavos, its choices counted. */
export function totalDeRenglon(r: Pick<RenglonNuevo, 'precio' | 'cantidad' | 'elecciones'>): number {
  return r.cantidad * r.elecciones.reduce((suma, e) => suma + e.extra, r.precio);
}

function suelto(x: unknown): string | null {
  exige(x === null || typeof x === 'string');
  return x;
}

function renglonNuevo(x: unknown): RenglonNuevo {
  const r = objeto(x);
  return {
    id: texto(r.id),
    platillo: suelto(r.platillo),
    tamanoId: suelto(r.tamanoId),
    nombre: texto(r.nombre),
    tamano: suelto(r.tamano),
    precio: entero(r.precio),
    cantidad: entero(r.cantidad),
    nota: suelto(r.nota),
    elecciones: lista(r.elecciones).map((y) => {
      const e = objeto(y);
      return { opcion: suelto(e.opcion), grupo: texto(e.grupo), nombre: texto(e.nombre), extra: entero(e.extra) };
    }),
    ...(r.enPromo === true ? { enPromo: true } : null),
  };
}

/** The lines of an order still being made, read back. */
export const renglonesNuevosOf = (v: unknown): readonly RenglonNuevo[] | null => leido(() => lista(v).map(renglonNuevo)) ?? null;

function promoNueva(x: unknown): NonNullable<PedidoNuevo['promo']> {
  const p = objeto(x);
  const r = objeto(p.regla);
  const tipo = TIPOS_DE_REGLA.find((t) => t === r.tipo);
  exige(tipo !== undefined);
  return { id: texto(p.id), nombre: texto(p.nombre), regla: { tipo, valor: oNada(r.valor, entero) } };
}

function mesaNueva(x: unknown): MesaDePedido {
  const m = objeto(x);
  momento(m.desde);
  return { sentada: texto(m.sentada), mesa: suelto(m.mesa), desde: texto(m.desde) };
}

/** An order still on the phone, read back; anything that is not whole is `null`. */
export function pedidoNuevoOf(v: unknown): PedidoNuevo | null {
  return (
    leido((): PedidoNuevo => {
      const n = objeto(v);
      momento(n.en);
      if (n.paraLas !== null) momento(n.paraLas);
      const renglones = lista(n.renglones).map(renglonNuevo);
      exige(renglones.length > 0);
      return {
        id: texto(n.id),
        folio: suelto(n.folio),
        canal: texto(n.canal),
        comer: texto(n.comer),
        nombre: suelto(n.nombre),
        nota: suelto(n.nota),
        paraLas: suelto(n.paraLas),
        en: texto(n.en),
        renglones,
        ...(n.promo === undefined ? null : { promo: promoNueva(n.promo) }),
        ...(n.mesa === undefined ? null : { mesa: mesaNueva(n.mesa) }),
        ...(n.envio === undefined ? null : { envio: envioNuevo(n.envio) }),
        ...(typeof n.lugar === 'string' ? { lugar: n.lugar } : null),
      };
    }) ?? null
  );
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
/** What is owed, which may be below nothing. */
function saldo(v: unknown): number {
  const dicho = texto(v);
  return dicho.startsWith('-') ? -dinero(dicho.slice(1)) : dinero(dicho);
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
    platillo: oNada(l.dish_id, texto),
    tamanoId: oNada(l.size_id, texto),
    nombre: texto(l.name),
    tamano: oNada(l.size, texto),
    precio: dinero(l.price),
    cantidad: l.quantity,
    nota: oNada(l.note, texto),
    total: dinero(l.total),
    // ⚠️ Card 136's, and what is said of a line, never what it needs: one it cannot read is not cancelled.
    cancelado: typeof l.cancelled_at === 'string',
    cambiado: typeof l.replaced_by === 'string',
    porque: dicho(l.cancel_reason),
    elecciones: lista(l.choices).map((w) => {
      const c = objeto(w);
      return { opcion: oNada(c.option_id, texto), grupo: texto(c.group), nombre: texto(c.name), extra: dinero(c.extra_price) };
    }),
    ...(l.in_promo === true ? { enPromo: true } : null),
    ...(typeof l.covered === 'number' ? { cubiertos: l.covered } : null),
  };
}

/** ⚠️ `0127`'s: absent from an answer older than it. */
function promoDe(v: unknown): PromoDePedido | null {
  if (v === undefined || v === null) return null;
  const p = objeto(v);
  const tipo = TIPOS_DE_REGLA.find((t) => t === p.kind);
  const valor = oNada(p.value, dinero);
  return { id: texto(p.id), nombre: texto(p.name), quita: dinero(p.off), regla: tipo === undefined ? null : { tipo, valor: valor === null || tipo === 'pesos' ? valor : Math.round(valor / 100) } };
}

/** ⚠️ `0152`'s: absent from an answer older than it. */
function envioLeido(v: unknown): EnvioDePedido | null {
  if (v === undefined || v === null) return null;
  const e = objeto(v);
  return { costo: oNada(e.fee, dinero), zona: dicho(e.area) };
}

function pedido(v: unknown): Pedido {
  const o = objeto(v);
  return {
    id: texto(o.id),
    dia: dia(o.day),
    folio: texto(o.folio),
    canal: texto(o.channel),
    comer: texto(o.eat),
    sentada: oNada(o.sitting_id ?? null, texto),
    // ⚠️ Absent from an answer older than `0152`.
    mesas: o.sitting_tables === undefined || o.sitting_tables === null ? [] : lista(o.sitting_tables).map(texto),
    ...(typeof o.location_id === 'string' ? { lugar: o.location_id } : null),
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
    // ⚠️ `0117`'s: absent from an answer older than it, and then nobody is told what is owed.
    debe: o.due === undefined ? null : saldo(o.due),
    pagos: (o.payments === undefined ? [] : lista(o.payments)).map((w) => {
      const y = objeto(w);
      return { id: texto(y.id), devuelve: y.kind === 'devolucion' ? texto(y.refund_of) : null, metodo: texto(y.method), monto: dinero(y.amount), propina: dinero(y.tip), recibido: oNada(y.tendered, dinero) };
    }),
    descuentos: (o.discounts === undefined ? [] : lista(o.discounts)).map((w) => {
      const d = objeto(w);
      return { id: texto(d.id), monto: dinero(d.amount), porque: texto(d.reason), quitado: typeof d.cancelled_at === 'string' };
    }),
    promo: promoDe(o.promo),
    envio: envioLeido(o.delivery),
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

/** The orders not squared, as `kitchen_orders_owed` answers them; `hoy` is the caller's. */
export function porCobrarFrom(data: unknown, hoy: string): Pedidos | undefined {
  return leido(() => ({ seOfrecen: true, hoy, pedidos: lista(objeto(data).orders).map(pedido) }));
}

/** In the place of a day, in the key: what is not squared. ⚠️ Kept as another day's list is, so a send that lands is drawn in it. */
export const POR_COBRAR = 'por-cobrar';

/** Today's orders are cached and kept on the phone under this. */
export const PEDIDOS_KEY = ['cocina', 'pedidos'] as const;
/** Another day's: read when she asks for it, never kept on the phone. */
export const PEDIDOS_DE_UN_DIA_KEY = ['cocina', 'pedidos-de-un-dia'] as const;

/** Cached under the login and the kitchen, Cocina's rule; `dia` `null` is today's. */
export function pedidosKey(userId: string | null, kitchenId: string | null, dia: string | null = null): readonly unknown[] {
  return dia === null ? [...PEDIDOS_KEY, userId ?? '', kitchenId ?? ''] : [...PEDIDOS_DE_UN_DIA_KEY, userId ?? '', kitchenId ?? '', dia];
}
