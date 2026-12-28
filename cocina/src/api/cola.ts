// ============================================================================
// HER HANDOVERS AND HER THUMBS, KEPT ON THE PHONE UNTIL THEY GO. Plan task
// `10.5b-iv-b` — the handover with no signal (the owner's questions 7–10 of
// 2026-11-05: *"it works without signal"*). ADR-035 §2.6, *Offline*: the phone
// writes to a local queue, draws it at once, and sends it when it can; a retry is
// free because the database keeps the first.
//
// ⚠️⚠️ ONE PATH, ONLINE AND OFFLINE (Wera's C10.3): *Ya cobré y lo entregué* and her
// thumb are ALWAYS queued first and sent from the queue, never awaited by the screen.
// A write on a weak signal waits up to 30 seconds for its answer (`@/lib/plazo`); a
// neighbour is standing at the counter. So the screen is told nothing about the
// network — it draws what waits (`conCola`) — and a refusal that comes back later is
// drawn on the order it belongs to (`rechazos`).
//
// ⚠️ WHAT THE DATABASE ALREADY DOES FOR IT (`0079`, `0080`): `hand_over_reservation`
// and `rate_neighbour` take `p_at`, her phone's moment, kept between the order's
// making and now; a second handover keeps the first moment; the same thumb sent again
// answers it. So a send whose answer was lost is sent again and nothing doubles.
//
// ⚠️⚠️ A THUMB NEVER GOES AHEAD OF ITS HANDOVER: `rate_neighbour` refuses a thumb on
// an order that is not collected yet (`TD022`). The queue is sent in the order it was
// made, and an order whose earlier send did not go keeps its later ones waiting.
//
// ⚠️ AT MOST ONE OF EACH PER ORDER (`encolar`): a second handover changes nothing —
// the database keeps the first; a second thumb replaces the first's content and keeps
// its moment and its place — the database would keep the first moment of a change
// too; a handover clears a *No se presentó* waiting for the same order — `0080`'s
// *Sí pasó* deletes that thumb.
//
// ⚠️ IT LIVES IN THE PHONE'S KEY-VALUE STORE (`@/lib/store`, SQLite under it), ONE
// KEY, NOT A TABLE OF ITS OWN — unlike Wera's outbox (`app/src/lib/outboxDb.ts`): a
// fonda's queue is a few handovers, read and written whole and synchronously, so the
// whole of it can be run by the suite against a store in memory (`test/cola.test.ts`),
// where Wera's SQLite half is deliberately untestable. Its own key, so neither the
// session's removal nor the cache's touches it. ⚠️ AND IT OUTLIVES *Cerrar sesión*:
// each send names the login that made it and is sent only while that login is in
// (`usuario`) — a handover is her record, and another person's session would sign it.
//
// Nothing here talks: the sends, the store and the clock are handed in
// (`PuertosDeCola`); `@/lib/cola` binds them.
//
// ⚠️⚠️ `10.9e-ii` — THE CARD'S TWO KINDS: A STAMP (`give_stamp`) AND A REWARD (`give_reward`) FROM A
// SCAN OF HER CODE THE PHONE COULD NOT SEND (G16: the kitchen's side works with no signal). Each is
// sent with the scan's moment (`p_at`) — the database checks her code at that moment, up to 7 days
// back (`0085`) — and is ABOUT NO ORDER: its `reserva` holds the scan's own id (`@/lib/tarjeta`'s
// `escaneoId`), so the same code read twice is one send, and a stamp waits behind nothing. Unlike
// a handover, ONLY WHAT HAD NO SIGNAL GOES HERE: with signal the screen asks at once, because what
// the database answers — *ganó*, *ya tiene su sello de hoy* — is what the kitchen tells her at the
// counter. ⚠️ A SCAN IS ANSWERED, NOT REFUSED (`0085`): a code that no longer fits, or a stamp she
// already had, LANDS — so a landed answer that gave nothing is drawn as a refusal (`resultado`,
// with her name), on *Sellar*, for a day.
//
// ⚠️ CARD 131, *HOY YA NO HAY* (`set_dish_out`): a dish, a size or an option marked out, or back. ALWAYS through
// here, as a handover is — the phone is in one hand and the pan in the other. Its `reserva` holds what it is about
// (`platillo:<id>`), so ONE WAITS PER THING: another tap on it replaces what waits, moment and all, because the
// database keeps the LATEST tap. `0113` never refuses one for being late or for naming what is gone.
//
// ⚠️ CARD 137, HOW FAR ALONG AN ORDER IS (`set_order_state`): always through here too. Its `reserva` is the order AND
// the state, so *Ya está listo* and *Ya lo entregué* tapped with no signal are both sent, each with its own moment.
// ⚠️ CARDS 156 AND 157, HER TILL (`open_till`, `move_till`, `count_till`): through here too. One that arrives after the
// till was closed is answered, not refused, and nothing is written: drawn as a refusal (`resultado: 'cerrada'`) for a day.
//
// ⚠️⚠️ CARD 153, WHAT NEEDS THE PIN OF WHOEVER RUNS THE KITCHEN (`TD038`: a refund, a discount, cancelling what is paid,
// money moved in a till): KEPT, never lost and never tried again on its own. It is marked (`pidePin`), written down, NOT
// drawn as done, and holds back nothing behind it; `@/ui/PorAutorizar` asks for the PIN with the ids it was sent with, and
// then it goes again (`autorizado`). One that waited when the app was closed is asked of the database once more when it
// opens: the team may be off by then, or she runs the kitchen now.
// ============================================================================

import {
  DIA_PARA_CALIFICAR_MS,
  NO_SE_PRESENTO,
  etiquetasDelLado,
  fallaDe,
  handOverArgs,
  noSePresentoArgs,
  rateNeighbourArgs,
  type Etiqueta,
  type Falla,
  type HandOverArgs,
  type RateNeighbourArgs,
  type Reserva,
  type SobreElVecino,
} from '@/api/apartados';
import { changeSittingArgs, openSittingArgs, pasoOf, type ChangeSittingArgs, type MesaGuardada, type OpenSittingArgs } from '@/api/mesas';
import { marcaOf, markLinesArgs, type MarkLinesArgs } from '@/api/comandas';
import type { Marca } from '@/lib/comandas';
import type { PasoDeMesa } from '@/lib/sala';
import { cardFrom, rewardArgs, stampArgs, type RewardArgs, type StampArgs } from '@/api/tarjeta';
import { sinPromoArgs, type PromoOnOrderArgs } from '@/api/promos';
import { setDishOutArgs, type QueNoHay, type SetDishOutArgs } from '@/api/platillos';
import {
  ESTADOS_DE_PEDIDO,
  cambioDePedidoOf,
  cancelOrderArgs,
  changeOrderArgs,
  descuentoNuevoOf,
  devolucionNuevaOf,
  envioNuevoOf,
  setOrderDeliveryArgs,
  discountOrderArgs,
  pagosNuevosOf,
  payOrderArgs,
  pedidoNuevoOf,
  refundPaymentArgs,
  setOrderStateArgs,
  takeOrderArgs,
  type CambioDePedido,
  type CancelOrderArgs,
  type ChangeOrderArgs,
  type DescuentoNuevo,
  type DevolucionNueva,
  type DiscountOrderArgs,
  type EnvioNuevo,
  type EstadoDePedido,
  type PagoNuevo,
  type PayOrderArgs,
  type PedidoNuevo,
  type RefundPaymentArgs,
  type SetOrderDeliveryArgs,
  type SetOrderStateArgs,
  type TakeOrderArgs,
} from '@/api/pedidos';
import {
  cajaNuevaOf,
  conteoNuevoOf,
  countTillArgs,
  moveTillArgs,
  movimientoNuevoOf,
  openTillArgs,
  type CajaGuardada,
  type CajaNueva,
  type ConteoNuevo,
  type CountTillArgs,
  type MoveTillArgs,
  type MovimientoNuevo,
  type OpenTillArgs,
} from '@/api/caja';
import { cancelPurchaseArgs, compraNuevaOf, savePurchaseArgs, type CancelPurchaseArgs, type CompraNueva, type SavePurchaseArgs } from '@/api/compras';
import { markSupplyArgs, marcaNuevaOf, type MarcaNueva, type MarkSupplyArgs } from '@/api/insumos';
import { cancelWasteArgs, mermaNuevaOf, saveWasteArgs, type CancelWasteArgs, type MermaNueva, type SaveWasteArgs } from '@/api/merma';
import { NO_ES_DE_SU_PUESTO, PIDE_PIN, type Permiso } from '@/api/poderes';
import { readKey, writeKey, type DeviceStore } from '@/lib/store';

/** The one key the queue is written under. ⚠️ Namespaced: the store is shared with the session and the cache. */
export const COLA_KEY = 'cocina.cola';

/** The shape written, as a version. A blob of another shape is read as empty, never as this one. */
export const COLA_FORMA = 1;

/** How long a refusal stays drawn on its order. Past it, the order says what the database says. */
export const RECHAZO_MS = 24 * 60 * 60_000;

/** Card 226: and how long one of an order, a till or a supply is kept, for *Hoy* to say it: until she has read it (`visto`), or this. */
export const RECHAZO_SIN_VER_MS = 30 * RECHAZO_MS;

// ----------------------------------------------------------------------------
// What waits
// ----------------------------------------------------------------------------

interface EnvioBase {
  /** The login that made it — the only one it is sent for. */
  readonly usuario: string;
  /** Her kitchen, so a screen counts and draws only the open kitchen's. */
  readonly cocina: string;
  /**
   * The reservation it is about. With `tipo`, its identity: one of each per order. ⚠️ `10.9e-ii`: for a
   * stamp or a reward, the scan's own id — no order.
   */
  readonly reserva: string;
  /** When she tapped, ISO — sent as `p_at`, the moment it happened. */
  readonly en: string;
  /** Raised by every change of its content, so a send that went out before a change never removes the change. */
  readonly version: number;
  /** ⚠️ Card 153: the database keeps it for whoever runs the kitchen, and it waits here for her PIN (`permisoDe`). */
  readonly pidePin?: true;
  /** ⚠️ An order or a charge the database read and will never take as it is (`NUNCA`): kept, never drawn as charged, and said (`@/ui/NoEntro`). */
  readonly noEntra?: true;
  /** Card 151: on the kitchen's own device, the turn it was done in (`@/api/turno`): whose it is, whoever is there when it goes. */
  readonly turno?: string;
}

/** *Ya cobré y lo entregué*, *Ya la serví* or *Sí pasó*. */
export interface EntregaEnCola extends EnvioBase {
  readonly tipo: 'entrega';
  /** Card 156: the till this phone charges to, said only where more than one is open. */
  readonly caja?: string;
}

/** Her thumb — up or down with the labels of its side, or *No se presentó* alone. */
export interface PulgarEnCola extends EnvioBase {
  readonly tipo: 'pulgar';
  readonly arriba: boolean;
  readonly etiquetas: readonly Etiqueta[];
}

/** `10.9e-ii`: *Dar sello* on her code, scanned with no signal — `give_stamp` at the scan's moment. */
export interface SelloEnCola extends EnvioBase {
  readonly tipo: 'sello';
  readonly codigo: string;
  /** The phone her QR named; `null` when she typed six digits. */
  readonly llave: string | null;
  /** ⚠️ `10.9o`: the scan's own id, the try that found no signal had it too — so whichever lands, it is given once. `null` before it. */
  readonly dada: string | null;
}

/** `10.9e-ii`: her *Cobras: …* code, scanned with no signal — `give_reward` for the reward it names. */
export interface PremioEnCola extends EnvioBase {
  readonly tipo: 'premio';
  readonly codigo: string;
  readonly llave: string | null;
  readonly premio: string;
}

/** Card 131: *Hoy ya no hay* of one thing on her menu (`noHay`), or that there is again. */
export interface AgotadoEnCola extends EnvioBase {
  readonly tipo: 'agotado';
  readonly que: QueNoHay;
  readonly cosa: string;
  readonly noHay: boolean;
  /** Card 227: at that place alone. */
  readonly lugar?: string;
}

/**
 * Card 197: one tap on her tables. ⚠️ ALWAYS through here, so a table is opened and freed with no signal. Each is made
 * once and has its own id: `reserva` is the sitting's id, `:`, and the tap's. ⚠️ They are sent in the order she tapped
 * them, all of a kitchen's (`temaDe`): one that waits holds back the rest, or two would be moved over each other.
 */
export interface MesaEnCola extends EnvioBase {
  readonly tipo: 'mesa';
  readonly paso: PasoDeMesa;
}

/**
 * Card 210: one tap on the kitchen's screen. Each has its own id (`reserva` is the order's, `:`, and the tap's), and an
 * order's are sent in the order she tapped them.
 */
export interface ComandaEnCola extends EnvioBase {
  readonly tipo: 'comanda';
  readonly marca: Marca;
}



/** The identity of a tap on her tables. */
export const reservaDePaso = (paso: PasoDeMesa): string => `${paso.sentada}:${paso.que === 'abrir' ? 'abrir' : paso.id}`;

/** Card 137: an order taken one step on, or back. */
export interface PedidoEnCola extends EnvioBase {
  readonly tipo: 'pedido';
  readonly pedido: string;
  readonly estado: EstadoDePedido;
}

/**
 * Cards 140 to 143: an order taken, what was charged for it, and one cancelled. ⚠️ ALWAYS through here, with signal or
 * without: a customer is standing there. Each is about ONE ORDER (`deQuePedido`), and nothing about an order goes ahead of
 * the order itself. `take_order` and `pay_order` know a repeated id, so one sent twice is taken and charged once.
 */
export interface TomaEnCola extends EnvioBase {
  readonly tipo: 'toma';
  readonly nuevo: PedidoNuevo;
}
/** `reserva` is its first payment's id: two charges of one order are two sends. */
export interface CobroEnCola extends EnvioBase {
  readonly tipo: 'cobro';
  readonly pedido: string;
  readonly pagos: readonly PagoNuevo[];
  readonly caja?: string;
}
export interface CancelaEnCola extends EnvioBase {
  readonly tipo: 'cancela';
  readonly pedido: string;
  readonly porque: string;
}
export interface CambiaEnCola extends EnvioBase {
  readonly tipo: 'cambia';
  readonly pedido: string;
  readonly cambio: CambioDePedido;
}
export interface DescuentaEnCola extends EnvioBase {
  readonly tipo: 'descuenta';
  readonly pedido: string;
  readonly descuento: DescuentoNuevo;
}
export interface DevuelveEnCola extends EnvioBase {
  readonly tipo: 'devuelve';
  readonly pedido: string;
  readonly devolucion: DevolucionNueva;
  readonly caja?: string;
}
/** Card 214: what an order is charged for delivering it, said or said again. */
export interface DomicilioEnCola extends EnvioBase {
  readonly tipo: 'domicilio';
  readonly pedido: string;
  readonly envio: EnvioNuevo;
}
/** ⚠️ Their `reserva` starts with the order's id and `:`, so a refusal is drawn on the order (`rechazoDePedido`). */
export type DeUnPedido = PedidoEnCola | TomaEnCola | CobroEnCola | CancelaEnCola | CambiaEnCola | DescuentaEnCola | DevuelveEnCola | DomicilioEnCola;

/**
 * Cards 156 and 157: a till opened, money moved in or out of it, and one counted. ⚠️ ALWAYS through here, so it is opened
 * and counted with no signal, and nothing of a till goes ahead of its opening. ⚠️ ONE COUNTED IS NEVER ASKED TWICE: its id
 * is made once. Their `reserva` starts with the till's id and `:`.
 */
export interface AbreEnCola extends EnvioBase {
  readonly tipo: 'abre';
  readonly nueva: CajaNueva;
}
export interface MueveEnCola extends EnvioBase {
  readonly tipo: 'mueve';
  readonly caja: string;
  readonly movimiento: MovimientoNuevo;
}
export interface CuentaEnCola extends EnvioBase {
  readonly tipo: 'cuenta';
  readonly caja: string;
  readonly conteo: ConteoNuevo;
}
export type DeUnaCaja = AbreEnCola | MueveEnCola | CuentaEnCola;

/**
 * Cards 203 and 204: what somebody said of a supply. ⚠️ ALWAYS through here, and in the order she said it. Its `reserva` starts
 * with the supply's id and `:`.
 */
export interface InsumoEnCola extends EnvioBase {
  readonly tipo: 'insumo';
  readonly marca: MarcaNueva;
}

/** Card 185: something she bought, whole. ⚠️ Never lost: what the database does not take waits here, drawn, until she takes it off. */
export interface CompraEnCola extends EnvioBase {
  readonly tipo: 'compra';
  readonly compra: CompraNueva;
}

/** Card 185: something thrown away. ⚠️ Never lost, as a purchase. */
export interface MermaEnCola extends EnvioBase {
  readonly tipo: 'merma';
  readonly merma: MermaNueva;
}

/**
 * Card 185: one taken off while it still waited here. ⚠️ ITS SEND MAY HAVE ARRIVED AND ITS ANSWER BEEN LOST: off this phone alone, it would
 * come back by itself. That it never arrived is as good (`NO_LLEGO`).
 */
export interface QuitaEnCola extends EnvioBase {
  readonly tipo: 'quita';
  readonly que: 'compra' | 'merma';
  readonly cual: string;
}

export type Envio = QuitaEnCola | EntregaEnCola | PulgarEnCola | SelloEnCola | PremioEnCola | AgotadoEnCola | DeUnPedido | DeUnaCaja | InsumoEnCola | CompraEnCola | MermaEnCola | MesaEnCola | ComandaEnCola;

/** Whether a send is about a till. */
export const esDeCaja = (e: { readonly tipo: Envio['tipo'] }): boolean =>
  e.tipo === 'abre' || e.tipo === 'mueve' || e.tipo === 'cuenta';

/** The order a send is about, or `null` when it is about none. */
export function deQuePedido(e: Envio): string | null {
  return e.tipo === 'toma' ? e.nuevo.id : 'pedido' in e ? e.pedido : null;
}
/**
 * A till that was not opened because another was open there: what waits for it goes to that one, or its cash would be
 * in a till that never was. ⚠️ The `reserva` too: it starts with its till's id.
 */
export function enLaCaja(e: Envio, noSeAbrio: AbreEnCola, caja: string): Envio {
  const suya = noSeAbrio.nueva.id;
  if (e.usuario !== noSeAbrio.usuario || e.cocina !== noSeAbrio.cocina || !('caja' in e) || e.caja !== suya) return e;
  return esDeCaja(e) ? { ...e, caja, reserva: `${caja}${e.reserva.slice(suya.length)}` } : { ...e, caja };
}
/** What a send waits behind: its order, its till, its supply, a kitchen's tables, or its reservation. */
export function temaDe(e: Envio): string {
  if (e.tipo === 'mesa') return `mesas:${e.cocina}`;
  if (e.tipo === 'comanda') return e.marca.pedido;
  if (e.tipo === 'insumo') return e.marca.insumo;
  if (e.tipo === 'abre') return e.nueva.id;
  if (e.tipo === 'mueve' || e.tipo === 'cuenta') return e.caja;
  return deQuePedido(e) ?? e.reserva;
}

/**
 * Card 197: her tables' taps that wait for something else, and hold back nobody's table but their own.
 *
 * ⚠️ A TABLE IS FREED AFTER WHAT STILL WAITS ABOUT ITS ORDERS, a charge that asks for a PIN too: freed before its charge,
 * the database would write down for good that they left owing. ⚠️ And then nothing more of that sitting goes ahead of it,
 * nor anybody moved to a table that may be theirs. A sitting OPENED meanwhile goes: an order never waits for a table, and
 * `0133` frees with them only who was there by then.
 */
export function mesasRetenidas(envios: readonly Envio[], usuario: string): ReadonlySet<Envio> {
  const pedidos = new Set<string>();
  const sentadas = new Set<string>();
  const porLiberar = new Set<string>();
  const retenidas = new Set<Envio>();
  for (const e of envios) {
    if (e.usuario !== usuario) continue;
    const pedido = deQuePedido(e);
    if (pedido !== null) pedidos.add(pedido);
    if (e.tipo !== 'mesa') continue;
    const { paso, cocina } = e;
    const espera =
      sentadas.has(paso.sentada) ||
      (paso.que === 'juntar' && sentadas.has(paso.con)) ||
      (paso.que === 'liberar' && (paso.pedidos ?? []).some((id) => pedidos.has(id))) ||
      ((paso.que === 'mover' || (paso.que === 'separar' && paso.mesas !== null)) && porLiberar.has(cocina));
    if (!espera) continue;
    retenidas.add(e);
    sentadas.add(paso.sentada);
    if (paso.que === 'liberar') porLiberar.add(cocina);
  }
  return retenidas;
}

/** Whether a send is the card's — about a scan, not an order. */
export const esDeTarjeta = (e: { readonly tipo: Envio['tipo'] }): boolean => e.tipo === 'sello' || e.tipo === 'premio';

/** A send the database refused for good, drawn on its order until she acts on it again or a day passes. */
export interface Rechazo {
  readonly usuario: string;
  readonly cocina: string;
  readonly reserva: string;
  readonly tipo: Envio['tipo'];
  readonly falla: Falla;
  readonly en: string;
  /** ⚠️ `10.9e-ii`: a card's send that LANDED and gave nothing — `0085`'s result (`no_valido`, `ya_hoy`, …). */
  readonly resultado?: string;
  /** Her name as the answer gave it, when it gave one. */
  readonly nombre?: string;
  /** When the scan was made — what *Sellar* says it was. */
  readonly escaneo?: string;
  /** ⚠️ A card's send refused for good: the database's code and message, so *Sellar* says why (`tarjetaErrorMessage`). */
  readonly codigo?: string;
  readonly mensaje?: string;
  /** Card 156: the money moved in a till that was already closed, so she can write it down again. Centavos. ⚠️ Card 226: and what was counted, taken off or given back. */
  readonly monto?: number;
  /** ⚠️ Card 226: when she did it. With no signal for days, what it was about may be on no screen by then, and *Hoy* says it (`@/lib/noQuedo`). */
  readonly hecho?: string;
  /** What was thrown away, as it is called. */
  readonly cosa?: string;
  /** She has read it there. */
  readonly visto?: true;
}

/** Card 226: what *Hoy* says was not kept: about an order, a till, a supply, what she bought or threw away, a table or a handover. */
export const seDiceEnHoy = (e: { readonly tipo: Envio['tipo'] }): boolean =>
  esDeCaja(e) || ['pedido', 'toma', 'cobro', 'cancela', 'cambia', 'descuenta', 'devuelve', 'insumo', 'compra', 'merma', 'quita', 'mesa', 'comanda', 'entrega'].includes(e.tipo);

/** The money a send was about, in centavos. */
function montoDe(e: Envio): number | undefined {
  switch (e.tipo) {
    case 'mueve':
      return e.movimiento.monto;
    case 'cuenta':
      return e.conteo.contado;
    case 'abre':
      return e.nueva.fondo;
    case 'descuenta':
      return e.descuento.quita ? undefined : e.descuento.monto;
    case 'devuelve':
      return e.devolucion.monto + e.devolucion.propina;
    case 'cobro':
      return e.pagos.reduce((suma, p) => suma + p.monto, 0);
    case 'compra':
      return e.compra.total ?? (e.compra.renglones.some((r) => r.pagado === null) ? undefined : e.compra.renglones.reduce((suma, r) => suma + (r.pagado ?? 0), 0));
    default:
      return undefined;
  }
}

/** Card 226: what *Hoy* needs of a send that was not kept. */
function paraHoy(e: Envio): Pick<Rechazo, 'hecho' | 'monto' | 'cosa'> {
  if (!seDiceEnHoy(e)) return {};
  const monto = montoDe(e);
  return { hecho: e.en, ...(monto === undefined ? null : { monto }), ...(e.tipo === 'merma' ? { cosa: e.merma.nombre } : null) };
}

/** She has read what was not kept. */
export function vistos(estado: EstadoDeCola, cuales: readonly Rechazo[]): EstadoDeCola {
  return { ...estado, rechazos: estado.rechazos.map((r) => (cuales.includes(r) ? { ...r, visto: true as const } : r)) };
}

/** Everything the key holds. */
export interface EstadoDeCola {
  readonly envios: readonly Envio[];
  readonly rechazos: readonly Rechazo[];
}

export const VACIA: EstadoDeCola = { envios: [], rechazos: [] };

/** What a screen asks to queue. */
type LoNuevo =
  | { readonly tipo: 'comanda'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly marca: Marca }
  | { readonly tipo: 'mesa'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly paso: PasoDeMesa }
  | { readonly tipo: 'entrega'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly caja?: string }
  | { readonly tipo: 'abre'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly nueva: CajaNueva }
  | { readonly tipo: 'mueve'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly caja: string; readonly movimiento: MovimientoNuevo }
  | { readonly tipo: 'cuenta'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly caja: string; readonly conteo: ConteoNuevo }
  | { readonly tipo: 'compra'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly compra: CompraNueva }
  | { readonly tipo: 'merma'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly merma: MermaNueva }
  | { readonly tipo: 'quita'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly que: 'compra' | 'merma'; readonly cual: string }
  | { readonly tipo: 'insumo'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly marca: MarcaNueva }
  | {
      readonly tipo: 'agotado';
      readonly usuario: string;
      readonly cocina: string;
      readonly reserva: string;
      readonly en: Date;
      readonly que: QueNoHay;
      readonly cosa: string;
      readonly noHay: boolean;
      readonly lugar?: string;
    }
  | { readonly tipo: 'toma'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly nuevo: PedidoNuevo }
  | { readonly tipo: 'cobro'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly pedido: string; readonly pagos: readonly PagoNuevo[]; readonly caja?: string }
  | { readonly tipo: 'cancela'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly pedido: string; readonly porque: string }
  | { readonly tipo: 'cambia'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly pedido: string; readonly cambio: CambioDePedido }
  | { readonly tipo: 'descuenta'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly pedido: string; readonly descuento: DescuentoNuevo }
  | { readonly tipo: 'devuelve'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly pedido: string; readonly devolucion: DevolucionNueva; readonly caja?: string }
  | { readonly tipo: 'domicilio'; readonly usuario: string; readonly cocina: string; readonly reserva: string; readonly en: Date; readonly pedido: string; readonly envio: EnvioNuevo }
  | {
      readonly tipo: 'pedido';
      readonly usuario: string;
      readonly cocina: string;
      readonly reserva: string;
      readonly en: Date;
      readonly pedido: string;
      readonly estado: EstadoDePedido;
    }
  | {
      readonly tipo: 'sello';
      readonly usuario: string;
      readonly cocina: string;
      readonly reserva: string;
      readonly en: Date;
      readonly codigo: string;
      readonly llave: string | null;
      readonly dada: string;
    }
  | {
      readonly tipo: 'premio';
      readonly usuario: string;
      readonly cocina: string;
      readonly reserva: string;
      readonly en: Date;
      readonly codigo: string;
      readonly llave: string | null;
      readonly premio: string;
    }
  | {
      readonly tipo: 'pulgar';
      readonly usuario: string;
      readonly cocina: string;
      readonly reserva: string;
      readonly en: Date;
      readonly arriba: boolean;
      readonly etiquetas: readonly string[];
    };
/** `turno`: who is at the kitchen's own device. */
export type Nuevo = LoNuevo & { readonly turno?: string };

const mismo = (a: { tipo: string; reserva: string; usuario: string }, b: { tipo: string; reserva: string; usuario: string }) =>
  a.tipo === b.tipo && a.reserva === b.reserva && a.usuario === b.usuario;

const esNoSePresento = (e: Envio): boolean => e.tipo === 'pulgar' && e.etiquetas.includes(NO_SE_PRESENTO);

/** Her thumb's labels as the database takes them: *No se presentó* alone, else those of its side. */
function etiquetasDe(arriba: boolean, etiquetas: readonly string[]): Etiqueta[] {
  if (!arriba && etiquetas.includes(NO_SE_PRESENTO)) return [NO_SE_PRESENTO];
  return etiquetasDelLado(arriba, etiquetas);
}

/**
 * The queue with one more send. ⚠️ AT MOST ONE OF EACH PER ORDER — see the header — and a
 * refusal drawn on the same order and kind is cleared: she is trying again.
 */
export function encolar(estado: EstadoDeCola, nuevo: Nuevo): EstadoDeCola {
  const rechazos = estado.rechazos.filter((r) => !mismo(r, nuevo));
  if (nuevo.tipo === 'sello' || nuevo.tipo === 'premio') {
    // The same scan twice is one send: the database would answer the second `ya_hoy` or `ya_usado`.
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos };
    const base = { usuario: nuevo.usuario, cocina: nuevo.cocina, reserva: nuevo.reserva, en: nuevo.en.toISOString(), version: 1 };
    const envio: Envio =
      nuevo.tipo === 'sello'
        ? { tipo: 'sello', ...base, codigo: nuevo.codigo, llave: nuevo.llave, dada: nuevo.dada }
        : { tipo: 'premio', ...base, codigo: nuevo.codigo, llave: nuevo.llave, premio: nuevo.premio };
    return { envios: [...estado.envios, envio], rechazos };
  }
  if (nuevo.tipo === 'comanda') {
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos };
    return { envios: [...estado.envios, { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos };
  }
  if (nuevo.tipo === 'mesa') {
    // What was refused of her tables is no longer drawn: she saw it, and goes on.
    const otros = rechazos.filter((r) => !(r.tipo === 'mesa' && r.usuario === nuevo.usuario && r.cocina === nuevo.cocina));
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos: otros };
    return { envios: [...estado.envios, { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos: otros };
  }
  if (nuevo.tipo === 'descuenta' && nuevo.descuento.quita) {
    // Taken back while it waits for its PIN: it was never given, so there is nothing to take back.
    const suyo = estado.envios.find((e) => e.tipo === 'descuenta' && e.pidePin === true && e.usuario === nuevo.usuario && e.descuento.id === nuevo.descuento.id);
    if (suyo !== undefined) return { envios: estado.envios.filter((e) => e !== suyo), rechazos };
  }
  if (nuevo.tipo === 'toma' || nuevo.tipo === 'cobro' || nuevo.tipo === 'cancela' || nuevo.tipo === 'cambia' || nuevo.tipo === 'descuenta' || nuevo.tipo === 'devuelve' || nuevo.tipo === 'domicilio') {
    // Each of these is made once: the same one again is the one that waits.
    // ⚠️ What was refused on the same order is no longer drawn: she saw it, and is acting on it again.
    const pedido = nuevo.tipo === 'toma' ? nuevo.nuevo.id : nuevo.pedido;
    const suyos = rechazos.filter((r) => !r.reserva.startsWith(`${pedido}:`));
    const espera = estado.envios.find((e) => mismo(e, nuevo));
    // One waiting for its PIN is not drawn as done, so she may do it again: this one takes its place, and is asked again.
    if (espera?.pidePin === true) {
      const otra: Envio = { ...nuevo, en: nuevo.en.toISOString(), version: espera.version + 1 };
      return { envios: estado.envios.map((e) => (e === espera ? otra : e)), rechazos: suyos };
    }
    if (espera !== undefined) return { envios: estado.envios, rechazos: suyos };
    // ⚠️ One discount waiting per order: another in its place, never beside it, or one PIN would take both off ($26 of $17).
    const encima = (e: Envio) => nuevo.tipo === 'descuenta' && e.tipo === 'descuenta' && e.pidePin === true && !e.descuento.quita && e.pedido === nuevo.pedido && e.usuario === nuevo.usuario;
    return { envios: [...estado.envios.filter((e) => !encima(e)), { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos: suyos };
  }
  if (nuevo.tipo === 'abre' || nuevo.tipo === 'mueve' || nuevo.tipo === 'cuenta') {
    // ⚠️ What was refused of her tills is no longer drawn: she saw it, and goes on.
    const otros = rechazos.filter((r) => !(esDeCaja(r) && r.usuario === nuevo.usuario && r.cocina === nuevo.cocina));
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos: otros };
    return { envios: [...estado.envios, { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos: otros };
  }
  if (nuevo.tipo === 'quita') {
    // What it takes off goes with it: not sent any more, or sent already.
    const otros = estado.envios.filter((e) => !(e.usuario === nuevo.usuario && e.cocina === nuevo.cocina && e.reserva === `${nuevo.cual}:${nuevo.que}`));
    if (otros.some((e) => mismo(e, nuevo))) return { envios: otros, rechazos };
    return { envios: [...otros, { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos };
  }
  if (nuevo.tipo === 'compra' || nuevo.tipo === 'merma') {
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos };
    return { envios: [...estado.envios, { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos };
  }
  if (nuevo.tipo === 'insumo') {
    const { marca } = nuevo;
    // She sees it again on the list, and is saying it again.
    const otros = rechazos.filter((r) => !(r.tipo === 'insumo' && r.usuario === nuevo.usuario && r.reserva.startsWith(`${marca.insumo}:`)));
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos: otros };
    // ⚠️ Hay, poco, no hay, tapped one after another while they wait: the last one is what she meant.
    const encima = (e: Envio) =>
      marca.dicho.que === 'estado' && e.tipo === 'insumo' && e.usuario === nuevo.usuario && e.marca.dicho.que === 'estado' && e.marca.insumo === marca.insumo && e.marca.lugar === marca.lugar;
    return { envios: [...estado.envios.filter((e) => !encima(e)), { ...nuevo, en: nuevo.en.toISOString(), version: 1 }], rechazos: otros };
  }
  if (nuevo.tipo === 'agotado' || nuevo.tipo === 'pedido') {
    const antes = estado.envios.find((e) => mismo(e, nuevo));
    // The latest tap on the same thing takes the place of the one that waits, moment and all.
    const envio: Envio = { ...nuevo, en: nuevo.en.toISOString(), version: (antes?.version ?? 0) + 1 };
    return { envios: antes === undefined ? [...estado.envios, envio] : estado.envios.map((e) => (e === antes ? envio : e)), rechazos };
  }
  if (nuevo.tipo === 'entrega') {
    if (estado.envios.some((e) => mismo(e, nuevo))) return { envios: estado.envios, rechazos };
    const envios = estado.envios.filter((e) => !(esNoSePresento(e) && e.reserva === nuevo.reserva && e.usuario === nuevo.usuario));
    const entrega: EntregaEnCola = {
      tipo: 'entrega',
      usuario: nuevo.usuario,
      cocina: nuevo.cocina,
      reserva: nuevo.reserva,
      en: nuevo.en.toISOString(),
      version: 1,
      ...(nuevo.caja === undefined ? null : { caja: nuevo.caja }),
      ...(nuevo.turno === undefined ? null : { turno: nuevo.turno }),
    };
    return { envios: [...envios, entrega], rechazos };
  }
  const etiquetas = etiquetasDe(nuevo.arriba, nuevo.etiquetas);
  const antes = estado.envios.find((e) => mismo(e, nuevo));
  if (antes !== undefined && antes.tipo === 'pulgar') {
    return {
      envios: estado.envios.map((e) => (e === antes ? { ...antes, arriba: nuevo.arriba, etiquetas, version: antes.version + 1 } : e)),
      rechazos,
    };
  }
  const pulgar: PulgarEnCola = {
    tipo: 'pulgar',
    usuario: nuevo.usuario,
    cocina: nuevo.cocina,
    reserva: nuevo.reserva,
    en: nuevo.en.toISOString(),
    version: 1,
    arriba: nuevo.arriba,
    etiquetas,
  };
  return { envios: [...estado.envios, pulgar], rechazos };
}

/**
 * Card 153: what the PIN of whoever runs the kitchen would allow, for one send: the ids and the amount IT SENDS, which are
 * what the database spends the permission on. `null` for what is never kept for her.
 */
export function permisoDe(e: Envio): Permiso | null {
  if (e.tipo === 'cancela') return { que: 'devolver', de: [e.pedido] };
  if (e.tipo === 'cambia') return e.cambio.quita.length === 0 ? null : { que: 'devolver', de: e.cambio.quita.map((q) => q.id) };
  if (e.tipo === 'devuelve') return { que: 'devolver', de: [e.devolucion.id], monto: e.devolucion.monto + e.devolucion.propina };
  if (e.tipo === 'descuenta') return e.descuento.quita ? null : { que: 'descuento', de: [e.descuento.id], monto: e.descuento.monto };
  if (e.tipo === 'mueve') return { que: 'movimiento', de: [e.movimiento.id], monto: e.movimiento.monto };
  return null;
}

/** She put her PIN for it: it goes again, the same. ⚠️ Changed or gone meanwhile, nothing. */
export function autorizado(estado: EstadoDeCola, envio: Envio, visto?: number): EstadoDeCola {
  return {
    ...estado,
    envios: estado.envios.map((e) => {
      if (!mismo(e, envio) || e.version !== envio.version) return e;
      const { pidePin: _pidePin, noEntra: _noEntra, ...libre } = e;
      // A version more, so a drain already running tries it too.
      // ⚠️ What the sheet said was already off is what whoever put the PIN saw, and not what there was when it was asked for.
      const suyo = libre.tipo === 'descuenta' && visto !== undefined ? { ...libre, descuento: { ...libre.descuento, visto } } : libre;
      return { ...suyo, version: e.version + 1 } as Envio;
    }),
  };
}

/** She would rather not: it was never done, and it is as if she had not tapped. ⚠️ With those asked for beside it, still on their way. */
export function soltado(estado: EstadoDeCola, envio: Envio): EstadoDeCola {
  return { ...estado, envios: estado.envios.filter((e) => !(mismo(e, envio) && e.version === envio.version)) };
}

/** What one send asks of the database: its function's arguments, with her phone's moment. */
export type Llamada =
  | { readonly tipo: 'entrega'; readonly args: HandOverArgs }
  | { readonly tipo: 'pulgar'; readonly args: RateNeighbourArgs }
  | { readonly tipo: 'sello'; readonly args: StampArgs }
  | { readonly tipo: 'premio'; readonly args: RewardArgs }
  | { readonly tipo: 'agotado'; readonly args: SetDishOutArgs }
  | { readonly tipo: 'abreMesa'; readonly args: OpenSittingArgs }
  | { readonly tipo: 'cambiaMesa'; readonly args: ChangeSittingArgs }
  | { readonly tipo: 'comanda'; readonly args: MarkLinesArgs }
  | { readonly tipo: 'pedido'; readonly args: SetOrderStateArgs }
  | { readonly tipo: 'toma'; readonly args: TakeOrderArgs }
  | { readonly tipo: 'cobro'; readonly args: PayOrderArgs }
  | { readonly tipo: 'cancela'; readonly args: CancelOrderArgs }
  | { readonly tipo: 'cambia'; readonly args: ChangeOrderArgs }
  | { readonly tipo: 'descuenta'; readonly args: DiscountOrderArgs }
  | { readonly tipo: 'sinPromo'; readonly args: PromoOnOrderArgs }
  | { readonly tipo: 'devuelve'; readonly args: RefundPaymentArgs }
  | { readonly tipo: 'domicilio'; readonly args: SetOrderDeliveryArgs }
  | { readonly tipo: 'abre'; readonly args: OpenTillArgs }
  | { readonly tipo: 'mueve'; readonly args: MoveTillArgs }
  | { readonly tipo: 'cuenta'; readonly args: CountTillArgs }
  | { readonly tipo: 'compra'; readonly args: SavePurchaseArgs }
  | { readonly tipo: 'merma'; readonly args: SaveWasteArgs }
  | { readonly tipo: 'quitaCompra'; readonly args: CancelPurchaseArgs }
  | { readonly tipo: 'quitaMerma'; readonly args: CancelWasteArgs }
  | { readonly tipo: 'insumo'; readonly args: MarkSupplyArgs };

/** How soon after her tap a till's opening is still *now*, and not one that waited for signal. */
const RECIEN_MS = 10_000;
const esReciente = (en: Date, ahora: Date): boolean => ahora.getTime() >= en.getTime() && ahora.getTime() - en.getTime() < RECIEN_MS;

/** The neighbour's thumb and card carry nobody's name of the kitchen. */
const SIN_TURNO: readonly Llamada['tipo'][] = ['pulgar', 'sello', 'premio'];

/** `ahora`: when it is sent, which only a supply's mark and a till's opening say. `turno`: whose it is, on the kitchen's own device. */
export function llamadaDe(envio: Envio, ahora: Date = new Date(), turno: string | null = envio.turno ?? null): Llamada {
  const llamada = loQueLlama(envio, ahora);
  return turno === null || SIN_TURNO.includes(llamada.tipo) ? llamada : ({ ...llamada, args: { ...llamada.args, p_turn: turno } } as unknown as Llamada);
}

function loQueLlama(envio: Envio, ahora: Date): Llamada {
  const at = new Date(envio.en);
  if (envio.tipo === 'mesa') {
    const { paso } = envio;
    return paso.que === 'abrir' ? { tipo: 'abreMesa', args: openSittingArgs(envio.cocina, paso, envio.en) } : { tipo: 'cambiaMesa', args: changeSittingArgs(envio.cocina, paso, envio.en) };
  }
  if (envio.tipo === 'comanda') return { tipo: 'comanda', args: markLinesArgs(envio.cocina, envio.marca, envio.en) };
  if (envio.tipo === 'compra') return { tipo: 'compra', args: savePurchaseArgs(envio.cocina, envio.compra, at, ahora) };
  if (envio.tipo === 'merma') return { tipo: 'merma', args: saveWasteArgs(envio.cocina, envio.merma, at, ahora) };
  if (envio.tipo === 'quita') return envio.que === 'compra' ? { tipo: 'quitaCompra', args: cancelPurchaseArgs(envio.cocina, envio.cual) } : { tipo: 'quitaMerma', args: cancelWasteArgs(envio.cocina, envio.cual) };
  if (envio.tipo === 'insumo') return { tipo: 'insumo', args: markSupplyArgs(envio.cocina, envio.marca, at, ahora) };
  if (envio.tipo === 'agotado') return { tipo: 'agotado', args: setDishOutArgs(envio.cocina, envio.que, envio.cosa, envio.noHay, at, envio.lugar) };
  if (envio.tipo === 'toma') return { tipo: 'toma', args: takeOrderArgs(envio.cocina, envio.nuevo) };
  if (envio.tipo === 'cobro') return { tipo: 'cobro', args: payOrderArgs(envio.cocina, envio.pedido, envio.pagos, at, envio.caja) };
  if (envio.tipo === 'cambia') return { tipo: 'cambia', args: changeOrderArgs(envio.cocina, envio.pedido, envio.cambio, at) };
  if (envio.tipo === 'descuenta' && envio.descuento.promo === true) return { tipo: 'sinPromo', args: sinPromoArgs(envio.cocina, envio.pedido) };
  if (envio.tipo === 'descuenta') return { tipo: 'descuenta', args: discountOrderArgs(envio.cocina, envio.pedido, envio.descuento, at) };
  if (envio.tipo === 'devuelve') return { tipo: 'devuelve', args: refundPaymentArgs(envio.cocina, envio.devolucion, at, envio.caja) };
  if (envio.tipo === 'domicilio') return { tipo: 'domicilio', args: setOrderDeliveryArgs(envio.cocina, envio.pedido, envio.envio, at) };
  if (envio.tipo === 'abre') return { tipo: 'abre', args: openTillArgs(envio.cocina, envio.nueva, at, esReciente(at, ahora)) };
  if (envio.tipo === 'mueve') return { tipo: 'mueve', args: moveTillArgs(envio.cocina, envio.caja, envio.movimiento, at) };
  if (envio.tipo === 'cuenta') return { tipo: 'cuenta', args: countTillArgs(envio.cocina, envio.caja, envio.conteo, at) };
  if (envio.tipo === 'cancela') return { tipo: 'cancela', args: cancelOrderArgs(envio.cocina, envio.pedido, envio.porque, at) };
  if (envio.tipo === 'pedido') return { tipo: 'pedido', args: setOrderStateArgs(envio.cocina, envio.pedido, envio.estado, at) };
  if (envio.tipo === 'sello') {
    return { tipo: 'sello', args: stampArgs(envio.cocina, envio.codigo, envio.llave, envio.en, envio.dada) };
  }
  if (envio.tipo === 'premio') {
    return { tipo: 'premio', args: rewardArgs(envio.cocina, envio.codigo, envio.premio, envio.llave, envio.en) };
  }
  if (envio.tipo === 'entrega') return { tipo: 'entrega', args: handOverArgs(envio.reserva, at, envio.caja) };
  return {
    tipo: 'pulgar',
    args: envio.etiquetas.includes(NO_SE_PRESENTO)
      ? noSePresentoArgs(envio.reserva, at)
      : rateNeighbourArgs(envio.reserva, { arriba: envio.arriba, etiquetas: envio.etiquetas }, at),
  };
}

/**
 * The counter's computer is a new login each time it is opened (`0139`): what its earlier openings
 * left unsent AT THIS KITCHEN goes under the one open now, and never under a person's login.
 * `null` when there is nothing to take. `turnos`: which turn took the place of which (`@/api/turno`'s `mudados`).
 */
export function adoptar(estado: EstadoDeCola, anteriores: readonly string[], usuario: string, cocina: string, turnos: ReadonlyMap<string, string> = new Map()): EstadoDeCola | null {
  const suyo = (e: Envio) => e.cocina === cocina && e.usuario !== usuario && anteriores.includes(e.usuario);
  if (!estado.envios.some(suyo)) return null;
  const envios: Envio[] = [];
  for (const e of estado.envios) {
    const envio = suyo(e) ? { ...e, usuario, ...(e.turno === undefined ? null : { turno: turnos.get(e.turno) ?? e.turno }) } : e;
    if (!envios.some((otro) => mismo(otro, envio))) envios.push(envio);
  }
  return { ...estado, envios };
}

// ----------------------------------------------------------------------------
// Drawn over the read — what waits is what she sees
// ----------------------------------------------------------------------------

/** The sends of one login at one kitchen, in their order. */
export function deLaCocina(estado: EstadoDeCola, usuario: string | null, cocina: string | null): readonly Envio[] {
  if (usuario === null || cocina === null) return [];
  return estado.envios.filter((e) => e.usuario === usuario && e.cocina === cocina);
}

/**
 * Her reservations as the read says, with every handover still waiting laid over them —
 * `@/lib/apartados`' `conEntrega`'s rule: her moment, never before the order was made, and a
 * handover already recorded kept. ⚠️ So the order she just handed over never comes back as
 * *por entregar* while the send waits, and after a restart with no signal neither.
 */
export function reservasConCola(reservas: readonly Reserva[], envios: readonly Envio[]): Reserva[] {
  const entregas = new Map<string, Date>();
  for (const e of envios) if (e.tipo === 'entrega' && !entregas.has(e.reserva)) entregas.set(e.reserva, new Date(e.en));
  if (entregas.size === 0) return [...reservas];
  return reservas.map((r) => {
    const at = entregas.get(r.id);
    if (at === undefined || r.entregadaEn !== null) return r;
    return { ...r, entregadaEn: new Date(Math.max(at.getTime(), r.creadaEn.getTime())) };
  });
}

/**
 * What is said of each order's neighbour, with every send still waiting laid over it: a
 * waiting handover clears a *No se presentó* (`0080`'s *Sí pasó*) and ⚠️ OPENS HER THUMB as the
 * database will once it lands — `reservation_neighbours`' `rate_until`, her window's end plus 24
 * hours, sent only for a collected or released order, so a pending order's copy has none and,
 * handed over with no signal, it could not be rated anywhere but the code's screen (the review of
 * `10.5b-iv-b`); a waiting thumb is the thumb — its moment the first one's, as the database keeps
 * it, changeable for 24 hours. `reservas` are her reservations as drawn, for their windows.
 */
export function vecinosConCola(
  vecinos: Readonly<Record<string, SobreElVecino>>,
  envios: readonly Envio[],
  reservas: readonly Reserva[],
): Record<string, SobreElVecino> {
  const out: Record<string, SobreElVecino> = { ...vecinos };
  for (const e of envios) {
    if (e.tipo !== 'entrega' && e.tipo !== 'pulgar') continue;
    const sobre = out[e.reserva];
    if (e.tipo === 'entrega') {
      if (sobre === undefined) continue;
      const pulgar = sobre.pulgar !== null && sobre.pulgar.etiquetas.includes(NO_SE_PRESENTO) ? null : sobre.pulgar;
      const reserva = reservas.find((r) => r.id === e.reserva);
      // Her name is sent only while the neighbour's account exists — the database's `buyer_id is not null`.
      const calificarHasta =
        pulgar === null && sobre.vecino !== null && reserva !== undefined
          ? (sobre.calificarHasta ?? new Date(reserva.guardadaHasta.getTime() + DIA_PARA_CALIFICAR_MS))
          : sobre.calificarHasta;
      out[e.reserva] = { ...sobre, pulgar, calificarHasta };
      continue;
    }
    const previo = sobre?.pulgar ?? null;
    const dadoEn = previo !== null && !previo.reloj ? previo.dadoEn : new Date(e.en);
    out[e.reserva] = {
      vecino: sobre?.vecino ?? null,
      pulgar: {
        arriba: e.arriba,
        etiquetas: e.etiquetas,
        dadoEn,
        cambiarHasta: new Date(dadoEn.getTime() + DIA_PARA_CALIFICAR_MS),
        reloj: false,
      },
      calificarHasta: null,
    };
  }
  return out;
}

/** The refusal drawn on one order, if a send about it was refused in the last day. */
export function rechazoDe(estado: EstadoDeCola, usuario: string | null, reserva: string, now: Date): Rechazo | null {
  if (usuario === null) return null;
  const vivos = estado.rechazos.filter((r) => r.usuario === usuario && r.reserva === reserva && now.getTime() - new Date(r.en).getTime() < RECHAZO_MS);
  return vivos.length === 0 ? null : vivos[vivos.length - 1];
}

/** Cards 142 and 153: the last thing she did to an order that was refused in the last day: another phone got there first, or her post does not do it. */
export function rechazoDePedido(estado: EstadoDeCola, usuario: string | null, pedido: string, now: Date): Rechazo | undefined {
  return estado.rechazos.filter((r) => r.usuario === usuario && r.reserva.startsWith(`${pedido}:`) && now.getTime() - new Date(r.en).getTime() < RECHAZO_MS).at(-1);
}

/** ⚠️ `10.9e-ii`: her scans still on the phone — *Sellar* draws each, the oldest first. */
export function escaneosEnCola(envios: readonly Envio[]): readonly (SelloEnCola | PremioEnCola)[] {
  return envios.filter((e): e is SelloEnCola | PremioEnCola => e.tipo === 'sello' || e.tipo === 'premio');
}

/** ⚠️ `10.9e-ii`: the card's refusals of the last day at one kitchen — a scan that went late and gave nothing. */
export function rechazosDeTarjeta(estado: EstadoDeCola, usuario: string | null, cocina: string | null, now: Date): readonly Rechazo[] {
  if (usuario === null || cocina === null) return [];
  return estado.rechazos.filter(
    (r) => r.usuario === usuario && r.cocina === cocina && esDeTarjeta(r) && now.getTime() - new Date(r.en).getTime() < RECHAZO_MS,
  );
}

/** Card 131: what she marked out, or back, that has not been sent. */
export function agotadosEnCola(envios: readonly Envio[]): readonly AgotadoEnCola[] {
  return envios.filter((e): e is AgotadoEnCola => e.tipo === 'agotado');
}

/** Card 197: what she did with her tables that has not been sent. */
export function mesasEnCola(envios: readonly Envio[]): readonly MesaEnCola[] {
  return envios.filter((e): e is MesaEnCola => e.tipo === 'mesa');
}

/** Card 210: what the kitchen marked that has not been sent. */
export function comandasEnCola(envios: readonly Envio[]): readonly ComandaEnCola[] {
  return envios.filter((e): e is ComandaEnCola => e.tipo === 'comanda');
}

/** The last of it that was not kept: somebody else got there first. */
export function rechazoDeMesas(estado: EstadoDeCola, usuario: string | null, cocina: string | null, now: Date): Rechazo | undefined {
  return estado.rechazos.filter((r) => r.tipo === 'mesa' && r.usuario === usuario && r.cocina === cocina && now.getTime() - new Date(r.en).getTime() < RECHAZO_MS).at(-1);
}

/**
 * Card 137: the steps of her orders that have not been sent. ⚠️ One that waits for a PIN is not among them: it is not done. Nor the
 * money given back behind it: with the cancelling still to be allowed, the order would be drawn as owing what was paid.
 */
export function pedidosEnCola(envios: readonly Envio[]): readonly DeUnPedido[] {
  const esperan = new Set(envios.flatMap((e) => (e.pidePin === true ? [deQuePedido(e)] : [])));
  return envios.filter((e): e is DeUnPedido => deQuePedido(e) !== null && e.pidePin !== true && !(e.tipo === 'cobro' && e.noEntra === true) && !(e.tipo === 'devuelve' && esperan.has(e.pedido)));
}

/** What goes on its own once there is signal: not what waits for a person, nor what waits behind an order that was not taken. */
export function porEnviarSolos(envios: readonly Envio[]): readonly Envio[] {
  const sinTomar = new Set(envios.flatMap((e) => (e.noEntra === true && e.tipo === 'toma' ? [e.nuevo.id] : [])));
  return envios.filter((e) => e.pidePin !== true && e.noEntra !== true && !sinTomar.has(temaDe(e)));
}

/** How long what goes on its own may take before she is told it has not gone. */
const TARDA_MS = 8_000;

/** Whether something of this order is on this phone still: at once with no signal, and with it once it takes longer than a send. */
export function sigueAqui(envios: readonly Envio[], pedido: string, senal: boolean | null, ahora: Date): boolean {
  return porEnviarSolos(envios).some((e) => deQuePedido(e) === pedido && (senal === false || TARDA_MS < ahora.getTime() - new Date(e.en).getTime()));
}

/** The orders and the charges the database will not take as they are. */
export const losQueNoEntran = (envios: readonly Envio[]): readonly (TomaEnCola | CobroEnCola)[] =>
  envios.filter((e): e is TomaEnCola | CobroEnCola => e.noEntra === true && (e.tipo === 'toma' || e.tipo === 'cobro'));

/** What of this order the database would not take: the order itself, and nothing of it is kept; or only a charge of it. ⚠️ Neither is said as charged. */
export function noEntroDe(envios: readonly Envio[], pedido: string): 'toma' | 'cobro' | null {
  const suyos = losQueNoEntran(envios).filter((e) => temaDe(e) === pedido);
  return suyos.length === 0 ? null : suyos.some((e) => e.tipo === 'toma') ? 'toma' : 'cobro';
}

/** Cards 156 and 157: what she did with her tills that has not been sent. */
export function cajaEnCola(envios: readonly Envio[]): readonly DeUnaCaja[] {
  return envios.filter((e): e is DeUnaCaja => esDeCaja(e) && e.pidePin !== true);
}

/** Card 156: what she did with a till and the database did not keep, in the last day. */
export function rechazosDeCaja(estado: EstadoDeCola, usuario: string | null, cocina: string | null, now: Date): readonly Rechazo[] {
  if (usuario === null || cocina === null) return [];
  return estado.rechazos.filter((r) => r.usuario === usuario && r.cocina === cocina && esDeCaja(r) && now.getTime() - new Date(r.en).getTime() < RECHAZO_MS);
}

/** Cards 203 and 204: what was said of her supplies that has not been sent. */
export function insumosEnCola(envios: readonly Envio[]): readonly InsumoEnCola[] {
  return envios.filter((e): e is InsumoEnCola => e.tipo === 'insumo');
}

/** Card 185: what she bought that has not been sent. */
export function comprasEnCola(envios: readonly Envio[]): readonly CompraEnCola[] {
  return envios.filter((e): e is CompraEnCola => e.tipo === 'compra');
}

/** Card 185: what she threw away that has not been sent. */
export function mermaEnCola(envios: readonly Envio[]): readonly MermaEnCola[] {
  return envios.filter((e): e is MermaEnCola => e.tipo === 'merma');
}

/** And what the database did not keep of it, in the last day: how it is measured had changed. */
export function rechazosDeInsumos(estado: EstadoDeCola, usuario: string | null, cocina: string | null, now: Date): readonly Rechazo[] {
  if (usuario === null || cocina === null) return [];
  return estado.rechazos.filter((r) => r.usuario === usuario && r.cocina === cocina && r.tipo === 'insumo' && now.getTime() - new Date(r.en).getTime() < RECHAZO_MS);
}

/** Whether her handover of this order is still on the phone. */
export function entregaEsperando(envios: readonly Envio[], reserva: string): boolean {
  return envios.some((e) => e.tipo === 'entrega' && e.reserva === reserva);
}

// ----------------------------------------------------------------------------
// When a send fails — which failures wait, and which are the database's last word
// ----------------------------------------------------------------------------

/**
 * ⚠️ THE MESSAGE THE TWO FUNCTIONS REFUSE WITH WHEN THE ORDER IS NOT AT ONE OF HER KITCHENS
 * (`0079`, `0080`: `… that reservation is not at one of your kitchens`, `42501`). ⚠️⚠️ ONLY
 * THAT `42501` IS FINAL. The same code comes back when the call reached the database with
 * NO session — supabase-js sends the publishable key when it could not renew hers, and the
 * client roles have no EXECUTE on either function (`permission denied for function …`) —
 * which is a phone that has not renewed its sign-in yet, never a refusal of the handover.
 * `docs/checks/10.5b-iv-a-handover-contract.sh` asks a real PostgREST for both and holds
 * this pattern to the first and away from the second.
 */
export const NO_ES_DE_SU_COCINA = /reservation is not at one of your kitchens/;

/**
 * ⚠️ `10.9e-ii`: THE CARD'S FUNCTIONS' OWN `42501` (`0085`: `give_stamp: that kitchen is not one of yours`) — she
 * no longer works there; final, as the handover's is. Its own pattern: the one above is read by the handover's
 * contract check and its falsifier, word for word.
 */
export const NO_ES_SU_COCINA_DE_TARJETA = /that kitchen is not one of yours/;

/** `0133`'s own `42501` about a table, and `0136`'s about an order: hers no longer, or she does not work at that place. */
export const NO_ES_SU_MESA = /that (?:sitting|order) is not at one of your kitchens|you do not work at that place/;
/** Card 137: `set_order_state`'s own `42501` (`0114`), final for the same reason. */
export const NO_ES_SU_PEDIDO = /that order is not at one of your kitchens/;

/** `take_order`'s other one (`0114`): she does not work at that place. */
export const NO_TRABAJA_AHI = /you do not work at that place/;

/** `cancel_purchase` and `cancel_waste`: it never arrived, so there is nothing to take off. */
export const NO_LLEGO = /there is no such (?:purchase|waste) at your places/;
/** Theirs too, final: written on another day, and she does not run the kitchen. */
export const YA_NO_LO_QUITA = /cancel_(?:purchase|waste): whoever runs the kitchen/;

/** Cards 156 and 157: `0124`'s own `42501` about a till. */
export const NO_ES_SU_CAJA = /that till is not at one of your kitchens/;

/** Card 203: `0131`'s own about a supply that is not on that kitchen's list, and a purchase's and a waste's. ⚠️ One not known here would hold back everything after it. */
export const NO_ES_SU_INSUMO = /(?:mark_supply|save_purchase|save_waste): there is no such supply/;

/** The codes PostgREST answers when the token itself was refused — her sign-in, not the send. */
export const CODIGOS_DE_SESION: readonly string[] = ['PGRST301', 'PGRST302', 'PGRST303'];

/** The codes that are the database's last word on this send, and what she is told. */
export const FINALES: Readonly<Record<string, Falla>> = {
  // A label that cannot be true there now — the order changed under her thumb.
  '22023': 'cambio',
  // Nothing to rate there now, or its 24 hours are over.
  TD022: 'yaNoSeCalifica',
  // A value the function cannot read — never sent by this app; waiting would not change it.
  '22P02': 'otra',
  // ⚠️ `10.9e-ii`, the card's: Wera switched the card off; a shop; a reward that is not hers there.
  // (`TD028`, too many codes that fitted nothing, is NOT final: it waits, and the ladder tries again.)
  TD024: 'otra',
  TD013: 'otra',
  TD027: 'otra',
  // Cards 136 and 142: another phone changed that line, cancelled the order or gave that money back first.
  TD034: 'cambio',
  TD036: 'cambio',
  TD037: 'cambio',
  // And took something off it first.
  TD044: 'cambio',
};

/**
 * ⚠️ `10.9e-ii`: what a card's send that landed must have answered to have given what it was for. ⚠️ A REWARD
 * FROM THE QUEUE ANSWERED `ya_cobrado` GAVE NOTHING: it was claimed elsewhere first (her code shown at a second
 * phone, or again a minute later) — and the kitchen, told *Entrégaselo* with no signal, may have handed the meal
 * over twice. It is drawn on *Sellar* (the review of `10.9e-ii`), never counted as given.
 */
export const DIO: readonly string[] = ['primer', 'sello', 'gano', 'cobrado'];

/** A card's landed answer that gave nothing — her result and name — or `null` when it gave (or is not the card's). */
export function noDio(envio: Envio, respuesta: unknown): { readonly resultado: string; readonly nombre: string | null; readonly monto?: number } | null {
  if (envio.tipo === 'mesa') {
    const { hecho, porque } = respuesta as MesaGuardada;
    // Freed twice, reopened twice, separated twice: it is as she wanted.
    if (hecho || porque === 'abierta' || porque === 'sola' || (porque === 'libre' && envio.paso.que === 'liberar')) return null;
    return { resultado: porque ?? 'otro', nombre: null };
  }
  // One of that name was open there already, and it is the one to use.
  if (envio.tipo === 'abre') return (respuesta as CajaGuardada).hecho ? null : { resultado: 'abierta', nombre: null };
  // Card 156: somebody had closed that till first, so it was not written.
  if (esDeCaja(envio)) return (respuesta as CajaGuardada).hecho ? null : { resultado: 'cerrada', nombre: null, ...(envio.tipo === 'mueve' ? { monto: envio.movimiento.monto } : null) };
  if (!esDeTarjeta(envio)) return null;
  const card = cardFrom(respuesta);
  if (card === null || DIO.includes(card.result)) return null;
  return { resultado: card.result, nombre: card.name ?? null };
}

/**
 * What a failed send means for the queue:
 *   `senal`       no answer — the drain stops; the signal's ladder tries again
 *   `sesion`      her sign-in was not renewed — the drain stops, the same way
 *   `pin`         it needs the PIN of whoever runs the kitchen — kept and marked, the others go on
 *   `noEntra`     an order or a charge it will never take as it is — kept and marked, never lost, and she is told
 *   `esperar`     anything else unknown — this order's sends wait, the others go on
 *   `final`       the database's last word — the send leaves the queue, drawn on its order
 */
export type Desenlace =
  | { readonly tipo: 'senal' }
  | { readonly tipo: 'sesion' }
  | { readonly tipo: 'esperar' }
  | { readonly tipo: 'pin' }
  | { readonly tipo: 'noEntra' }
  /** There was nothing to do it to: as good as done. */
  | { readonly tipo: 'nada' }
  | { readonly tipo: 'final'; readonly falla: Falla };

/**
 * ⚠️ What a value says of itself: too big, badly written, against a rule of its table. The same send gets the same answer for ever, so
 * it never waits as if it were the signal (the walk of 2026-12-27: $165,505.50 handed over, *Cobrado*, and never kept). A code of two
 * phones at once (`23505`, `23503`) is not one of them.
 */
export const NUNCA = /^(22[0-9A-Z]{3}|23502|23514)$/;

/** What a PIN allows (`permisoDe`). */
const CON_PIN: readonly Envio['tipo'][] = ['cancela', 'cambia', 'devuelve', 'descuenta', 'mueve'];

/** Takes `unknown`: a dead link throws a `TypeError`, PostgREST answers an object. */
export function desenlaceDe(error: unknown, tipo?: Envio['tipo']): Desenlace {
  if (fallaDe(error) === 'sinSenal') return { tipo: 'senal' };
  if (typeof error !== 'object' || error === null) return { tipo: 'esperar' };
  const code = (error as { code?: unknown }).code;
  const message = (error as { message?: unknown }).message;
  if (typeof code === 'string' && CODIGOS_DE_SESION.includes(code)) return { tipo: 'sesion' };
  if (code === '42501') {
    if (tipo === 'quita' && typeof message === 'string' && NO_LLEGO.test(message)) return { tipo: 'nada' };
    const suya = typeof message === 'string' && [NO_ES_DE_SU_COCINA, NO_ES_SU_COCINA_DE_TARJETA, NO_ES_SU_PEDIDO, NO_TRABAJA_AHI, NO_ES_SU_CAJA, NO_ES_SU_INSUMO, NO_ES_SU_MESA, YA_NO_LO_QUITA].some((frase) => frase.test(message));
    return suya ? { tipo: 'final', falla: 'sesion' } : { tipo: 'sesion' };
  }
  // ⚠️ AN ORDER TAKEN AND ONE CHARGED ARE NEVER LOST: the food went out and the money came in. Refused for anything but
  // not being her kitchen's, they wait here, drawn in *Pedidos*, and the rest goes on. Nor what she bought or threw away (card 185):
  // at a place where she does not write any more, *Hoy* says it (`paraHoy`), and so it does with what will never be taken as it is.
  const nunca = typeof code === 'string' && NUNCA.test(code);
  if (tipo === 'toma' || tipo === 'cobro') return { tipo: nunca ? 'noEntra' : 'esperar' };
  if ((tipo === 'compra' || tipo === 'merma') && !nunca) return { tipo: 'esperar' };
  // Card 153: with the team on, `0121` keeps some things for whoever runs the kitchen, and others for another post.
  if (code === PIDE_PIN && tipo !== undefined && CON_PIN.includes(tipo)) return { tipo: 'pin' };
  if (code === PIDE_PIN || code === NO_ES_DE_SU_PUESTO) return { tipo: 'final', falla: 'otra' };
  if (typeof code === 'string' && code in FINALES) return { tipo: 'final', falla: FINALES[code] };
  if (typeof code === 'string' && NUNCA.test(code)) return { tipo: 'final', falla: 'otra' };
  return { tipo: 'esperar' };
}

/** Whether the database read the send and refused it, by its code: the link and her sign-in are working. */
export function contesto(error: unknown): boolean {
  const code = typeof error === 'object' && error !== null ? (error as { code?: unknown }).code : undefined;
  return typeof code === 'string' && /^(TD|P0|2[0-9]|42)[0-9A-Z]+$/.test(code);
}

// ----------------------------------------------------------------------------
// The store
// ----------------------------------------------------------------------------

const texto = (v: unknown): v is string => typeof v === 'string' && v !== '';
const momento = (v: unknown): v is string => texto(v) && !Number.isNaN(new Date(v).getTime());

/** ⚠️ The mark is read back too: one that waits for a PIN is still not done after a restart. */
function envioOf(v: unknown): Envio | null {
  const envio = envioSinMarca(v);
  if (envio === null) return null;
  const { pidePin, noEntra, turno } = v as { pidePin?: unknown; noEntra?: unknown; turno?: unknown };
  return { ...envio, ...(texto(turno) ? { turno } : null), ...(pidePin === true ? { pidePin: true as const } : null), ...(noEntra === true ? { noEntra: true as const } : null) };
}

function envioSinMarca(v: unknown): Envio | null {
  if (typeof v !== 'object' || v === null) return null;
  const e = v as Record<string, unknown>;
  if (!texto(e.usuario) || !texto(e.cocina) || !texto(e.reserva) || !momento(e.en)) return null;
  const version = typeof e.version === 'number' && Number.isInteger(e.version) && e.version > 0 ? e.version : 1;
  const base = { usuario: e.usuario, cocina: e.cocina, reserva: e.reserva, en: e.en, version };
  const caja = texto(e.caja) ? { caja: e.caja } : null;
  if (e.tipo === 'entrega') return { tipo: 'entrega', ...base, ...caja };
  const llave = typeof e.llave === 'string' && e.llave !== '' ? e.llave : null;
  if (e.tipo === 'sello' && texto(e.codigo)) return { tipo: 'sello', ...base, codigo: e.codigo, llave, dada: texto(e.dada) ? e.dada : null };
  if (e.tipo === 'premio' && texto(e.codigo) && texto(e.premio)) return { tipo: 'premio', ...base, codigo: e.codigo, llave, premio: e.premio };
  if (e.tipo === 'agotado' && (e.que === 'platillo' || e.que === 'tamano' || e.que === 'opcion') && texto(e.cosa) && typeof e.noHay === 'boolean') {
    return { tipo: 'agotado', ...base, que: e.que, cosa: e.cosa, noHay: e.noHay, ...(texto(e.lugar) ? { lugar: e.lugar } : {}) };
  }
  if (e.tipo === 'comanda') {
    const marca = marcaOf(e.marca);
    return marca === null ? null : { tipo: 'comanda', ...base, marca };
  }
  if (e.tipo === 'mesa') {
    const paso = pasoOf(e.paso);
    return paso === null ? null : { tipo: 'mesa', ...base, paso };
  }
  const estado = ESTADOS_DE_PEDIDO.find((x) => x === e.estado);
  if (e.tipo === 'pedido' && texto(e.pedido) && estado !== undefined) return { tipo: 'pedido', ...base, pedido: e.pedido, estado };
  if (e.tipo === 'toma') {
    const nuevo = pedidoNuevoOf(e.nuevo);
    return nuevo === null ? null : { tipo: 'toma', ...base, nuevo };
  }
  if (e.tipo === 'cobro' && texto(e.pedido)) {
    const pagos = pagosNuevosOf(e.pagos);
    return pagos === null ? null : { tipo: 'cobro', ...base, pedido: e.pedido, pagos, ...caja };
  }
  if (e.tipo === 'cambia' && texto(e.pedido)) {
    const cambio = cambioDePedidoOf(e.cambio);
    return cambio === null ? null : { tipo: 'cambia', ...base, pedido: e.pedido, cambio };
  }
  if (e.tipo === 'descuenta' && texto(e.pedido)) {
    const descuento = descuentoNuevoOf(e.descuento);
    return descuento === null ? null : { tipo: 'descuenta', ...base, pedido: e.pedido, descuento };
  }
  if (e.tipo === 'devuelve' && texto(e.pedido)) {
    const devolucion = devolucionNuevaOf(e.devolucion);
    return devolucion === null ? null : { tipo: 'devuelve', ...base, pedido: e.pedido, devolucion, ...caja };
  }
  if (e.tipo === 'domicilio' && texto(e.pedido)) {
    const envio = envioNuevoOf(e.envio);
    return envio === null ? null : { tipo: 'domicilio', ...base, pedido: e.pedido, envio };
  }
  if (e.tipo === 'abre') {
    const nueva = cajaNuevaOf(e.nueva);
    return nueva === null ? null : { tipo: 'abre', ...base, nueva };
  }
  if (e.tipo === 'mueve' && caja !== null) {
    const movimiento = movimientoNuevoOf(e.movimiento);
    return movimiento === null ? null : { tipo: 'mueve', ...base, ...caja, movimiento };
  }
  if (e.tipo === 'cuenta' && caja !== null) {
    const conteo = conteoNuevoOf(e.conteo);
    return conteo === null ? null : { tipo: 'cuenta', ...base, ...caja, conteo };
  }
  if (e.tipo === 'compra') {
    const compra = compraNuevaOf(e.compra);
    return compra === null ? null : { tipo: 'compra', ...base, compra };
  }
  if (e.tipo === 'merma') {
    const merma = mermaNuevaOf(e.merma);
    return merma === null ? null : { tipo: 'merma', ...base, merma };
  }
  if (e.tipo === 'quita') return (e.que === 'compra' || e.que === 'merma') && texto(e.cual) ? { tipo: 'quita', ...base, que: e.que, cual: e.cual } : null;
  if (e.tipo === 'insumo') {
    const marca = marcaNuevaOf(e.marca);
    return marca === null ? null : { tipo: 'insumo', ...base, marca };
  }
  if (e.tipo === 'cancela' && texto(e.pedido) && texto(e.porque)) return { tipo: 'cancela', ...base, pedido: e.pedido, porque: e.porque };
  if (e.tipo === 'pulgar' && typeof e.arriba === 'boolean' && Array.isArray(e.etiquetas)) {
    return { tipo: 'pulgar', ...base, arriba: e.arriba, etiquetas: etiquetasDe(e.arriba, e.etiquetas.filter(texto)) };
  }
  return null;
}

const TIPOS: readonly Envio['tipo'][] = ['entrega', 'pulgar', 'sello', 'premio', 'agotado', 'pedido', 'toma', 'cobro', 'cancela', 'cambia', 'descuenta', 'devuelve', 'domicilio', 'abre', 'mueve', 'cuenta', 'insumo', 'compra', 'merma', 'quita', 'mesa', 'comanda'];
const FALLAS: readonly Falla[] = ['sesion', 'cambio', 'yaNoSeCalifica', 'sinSenal', 'otra'];

/** A refusal's SQLSTATE and message, as strings, when it has them. */
function codigoYMensaje(error: unknown): { codigo?: string; mensaje?: string } {
  if (typeof error !== 'object' || error === null) return {};
  const { code, message } = error as { code?: unknown; message?: unknown };
  return { ...(typeof code === 'string' ? { codigo: code } : {}), ...(typeof message === 'string' ? { mensaje: message } : {}) };
}

function rechazoOf(v: unknown): Rechazo | null {
  if (typeof v !== 'object' || v === null) return null;
  const r = v as Record<string, unknown>;
  if (!texto(r.usuario) || !texto(r.cocina) || !texto(r.reserva) || !momento(r.en)) return null;
  const tipo = TIPOS.find((t) => t === r.tipo);
  if (tipo === undefined) return null;
  if (typeof r.falla !== 'string' || !(FALLAS as readonly string[]).includes(r.falla)) return null;
  const base: Rechazo = { usuario: r.usuario, cocina: r.cocina, reserva: r.reserva, tipo, falla: r.falla as Falla, en: r.en };
  return {
    ...base,
    ...(texto(r.resultado) ? { resultado: r.resultado } : {}),
    ...(texto(r.nombre) ? { nombre: r.nombre } : {}),
    ...(momento(r.escaneo) ? { escaneo: r.escaneo } : {}),
    ...(texto(r.codigo) ? { codigo: r.codigo } : {}),
    ...(texto(r.mensaje) ? { mensaje: r.mensaje } : {}),
    ...(typeof r.monto === 'number' ? { monto: r.monto } : {}),
    ...(momento(r.hecho) ? { hecho: r.hecho } : {}),
    ...(texto(r.cosa) ? { cosa: r.cosa } : {}),
    ...(r.visto === true ? { visto: true as const } : {}),
  };
}

/**
 * The queue as the phone holds it. ⚠️ A SEND IT CANNOT READ IS LEFT OUT, never the queue — and
 * a blob of another shape is empty: hydrating one this code does not understand would send
 * something nobody asked for.
 */
export function leerCola(store: DeviceStore | undefined): EstadoDeCola {
  const raw = readKey(store, COLA_KEY);
  if (raw === null) return VACIA;
  try {
    const parsed = JSON.parse(raw) as { forma?: unknown; envios?: unknown; rechazos?: unknown };
    if (parsed?.forma !== COLA_FORMA) return VACIA;
    const envios = (Array.isArray(parsed.envios) ? parsed.envios : []).map(envioOf).filter((e): e is Envio => e !== null);
    const rechazos = (Array.isArray(parsed.rechazos) ? parsed.rechazos : []).map(rechazoOf).filter((r): r is Rechazo => r !== null);
    return { envios, rechazos };
  } catch {
    return VACIA;
  }
}

/** The queue written whole, refusals older than a day dropped, but those *Hoy* has still to say. ⚠️ Synchronous: written before the screen says *Entregado*. */
export function escribirCola(store: DeviceStore | undefined, estado: EstadoDeCola, now: Date): EstadoDeCola {
  const limpio: EstadoDeCola = {
    envios: estado.envios,
    rechazos: estado.rechazos.filter((r) => now.getTime() - new Date(r.en).getTime() < (r.hecho !== undefined && r.visto !== true ? RECHAZO_SIN_VER_MS : RECHAZO_MS)),
  };
  writeKey(store, COLA_KEY, JSON.stringify({ forma: COLA_FORMA, ...limpio }));
  return limpio;
}

// ----------------------------------------------------------------------------
// The drain
// ----------------------------------------------------------------------------

/**
 * Why a drain stopped — Wera's `FlushStop` (`app/src/api/flush.ts`), word for word, because
 * the signal's machine (`@/api/connectivity`, Wera's twin) reads it:
 *   `drained`  nothing of this login's is left that could go
 *   `failed`   something waits — the ladder tries again
 *   `busy`     another drain is running over the same queue; nothing was attempted
 */
export type FlushStop = 'drained' | 'failed' | 'busy';

export interface Drenado {
  readonly stop: FlushStop;
  readonly llegaron: number;
  readonly rechazados: number;
  /** ⚠️ Something did not reach the database, or her sign-in did not. Never said of a send the database read and refused. */
  readonly cortado?: true;
}

/** What the drain is handed — every impure thing. `@/lib/cola` binds them. */
export interface PuertosDeCola {
  /** The queue as stored now. */
  leer(): EstadoDeCola;
  /** Store it — synchronously — and tell whoever draws it. */
  escribir(estado: EstadoDeCola): void;
  /** The login signed in now, or `null`. */
  usuario(): string | null;
  /**
   * Is that login the counter's computer (`0139`)? ⚠️ Closed, the database refuses it as not at that
   * kitchen, and a plate handed over with no signal would be lost: it stays for the next opening.
   */
  esMostrador?(): boolean;
  /** Card 151: its turn goes before it. The one to sign with, or `null`; throws as `enviar` does. */
  turno?(id: string): Promise<string | null>;
  /** The call. Throws the database's error, or the network's. */
  enviar(llamada: Llamada): Promise<unknown>;
  /**
   * ⚠️ It landed: draw it into the cached read and SAVE that, before it leaves the queue (`@/lib/cola`,
   * `@/api/llegada`) — awaited, because a read in flight is cancelled first.
   */
  llego(envio: Envio, respuesta: unknown): void | Promise<void>;
  /** ⚠️ It was refused: what it was about is read again BEFORE the send leaves, or the order is drawn as it was and charged so. */
  rechazado?(envio: Envio): Promise<void>;
  ahora(): Date;
}

/**
 * The one drain over the queue. ⚠️ SINGLE-FLIGHT: a second call while one runs answers `busy`
 * and sends nothing — two drains would send one handover twice and race a thumb's change.
 *
 * The signed-in login's sends only, each time the first in the queue's order not yet tried at
 * its present content (`version`) — so a send she makes while the drain runs goes in it too:
 *   - an order whose earlier send did not go keeps its later ones waiting (a thumb never
 *     ahead of its handover);
 *   - each read from the store as it goes, so a thumb changed while another send was on its
 *     way goes with her latest labels, and one removed meanwhile does not go;
 *   - landed: drawn into the cache and saved, then removed — unless she changed it while it
 *     was on its way, when its new content goes next;
 *   - no signal, or her sign-in not renewed: the drain stops;
 *   - the database's last word: removed, and drawn on its order (`rechazos`).
 * `drained` once nothing of hers is left; else `failed`, and the signal's ladder tries again.
 */
export function crearDrenaje(puertos: PuertosDeCola): { drenar(): Promise<Drenado> } {
  let corriendo = false;
  // Those whose PIN was asked for since the app opened: each is asked of the database again only when she puts it.
  const pedidas = new Set<string>();
  const clave = (e: Envio) => `${e.tipo}:${e.reserva}`;

  async function drenar(): Promise<Drenado> {
    if (corriendo) return { stop: 'busy', llegaron: 0, rechazados: 0 };
    corriendo = true;
    let llegaron = 0;
    let rechazados = 0;
    let cortado = false;
    try {
      const usuario = puertos.usuario();
      if (usuario === null) return { stop: 'drained', llegaron, rechazados };
      const detenidas = new Set<string>();
      const intentados = new Map<string, number>();
      for (;;) {
        // ⚠️ A NEW LOGIN ENDS THE DRAIN (the review of `10.5b-iv-b`): her sends would go on under the next
        // person's session — signed by them, or refused for good as not at their kitchens.
        if (puertos.usuario() !== usuario) break;
        const { envios } = puertos.leer();
        const retenidas = mesasRetenidas(envios, usuario);
        const yaSeVio = (e: Envio) => pedidas.has(`${clave(e)}:${e.version}`);
        const sinTomar = new Set(envios.flatMap((e) => (e.noEntra === true && e.tipo === 'toma' && yaSeVio(e) ? [e.nuevo.id] : [])));
        const envio = envios.find((e) => e.usuario === usuario && !retenidas.has(e) && !detenidas.has(temaDe(e)) && !sinTomar.has(temaDe(e)) && !((e.pidePin === true || e.noEntra === true) && pedidas.has(`${clave(e)}:${e.version}`)) && intentados.get(clave(e)) !== e.version);
        if (envio === undefined) break;
        intentados.set(clave(envio), envio.version);
        let respuesta: unknown;
        try {
          const turno = envio.turno === undefined || puertos.turno === undefined ? envio.turno : await puertos.turno(envio.turno);
          respuesta = await puertos.enviar(llamadaDe(envio, puertos.ahora(), turno));
        } catch (error) {
          if (puertos.esMostrador?.() === true && fallaDe(error) === 'sesion') {
            cortado = true;
            break;
          }
          const desenlace = desenlaceDe(error, envio.tipo);
          if (desenlace.tipo === 'senal' || desenlace.tipo === 'sesion') {
            cortado = true;
            break;
          }
          if (desenlace.tipo === 'nada') {
            const ahora = puertos.leer();
            puertos.escribir({ ...ahora, envios: ahora.envios.filter((e) => !(mismo(e, envio) && e.version === envio.version)) });
            llegaron += 1;
            continue;
          }
          if (desenlace.tipo === 'pin') {
            pedidas.add(`${clave(envio)}:${envio.version}`);
            const ahora = puertos.leer();
            if (envio.pidePin !== true) {
              puertos.escribir({ ...ahora, envios: ahora.envios.map((e) => (mismo(e, envio) && e.version === envio.version ? { ...e, pidePin: true } : e)) });
            }
            continue;
          }
          if (desenlace.tipo === 'noEntra') {
            // ⚠️ Asked again only when the app opens or she says so: Wera may take it by then.
            pedidas.add(`${clave(envio)}:${envio.version}`);
            rechazados += 1;
            const ahora = puertos.leer();
            puertos.escribir({ ...ahora, envios: ahora.envios.map((e) => (mismo(e, envio) && e.version === envio.version ? { ...e, noEntra: true } : e)) });
            continue;
          }
          if (desenlace.tipo === 'esperar') {
            if (!contesto(error)) cortado = true;
            detenidas.add(temaDe(envio));
            continue;
          }
          try {
            await puertos.rechazado?.(envio);
          } catch {
            // The drain's end reads it again.
          }
          const ahora = puertos.leer();
          const actual = ahora.envios.find((e) => mismo(e, envio));
          // She changed it while it was on its way — her change goes next, and decides — or replaced it
          // (*Sí pasó* removes a waiting *No se presentó*): either way no refusal is hers to read.
          if (actual === undefined || actual.version !== envio.version) continue;
          rechazados += 1;
          const rechazo: Rechazo = {
            usuario: envio.usuario,
            cocina: envio.cocina,
            reserva: envio.reserva,
            tipo: envio.tipo,
            falla: desenlace.falla,
            en: puertos.ahora().toISOString(),
            ...(esDeTarjeta(envio) ? { escaneo: envio.en, ...codigoYMensaje(error) } : {}),
            ...(esDeCaja(envio) || deQuePedido(envio) !== null ? codigoYMensaje(error) : {}),
            ...paraHoy(envio),
          };
          puertos.escribir({
            envios: ahora.envios.filter((e) => e !== actual),
            rechazos: [...ahora.rechazos.filter((r) => !mismo(r, rechazo)), rechazo],
          });
          continue;
        }
        try {
          await puertos.llego(envio, respuesta);
        } catch {
          // Drawing it failed — the drain's re-read draws it; the send itself landed.
        }
        llegaron += 1;
        const ahora = puertos.leer();
        const actual = ahora.envios.find((e) => mismo(e, envio));
        if (actual !== undefined && actual.version === envio.version) {
          // ⚠️ `10.9e-ii`: a scan answered with nothing given — drawn on *Sellar* as a refusal, for a day.
          const nada = noDio(envio, respuesta);
          const rechazos =
            nada === null
              ? ahora.rechazos
              : [
                  ...ahora.rechazos.filter((r) => !mismo(r, envio)),
                  {
                    usuario: envio.usuario,
                    cocina: envio.cocina,
                    reserva: envio.reserva,
                    tipo: envio.tipo,
                    falla: 'otra' as const,
                    en: puertos.ahora().toISOString(),
                    resultado: nada.resultado,
                    escaneo: envio.en,
                    ...(nada.nombre !== null ? { nombre: nada.nombre } : {}),
                    ...(nada.monto !== undefined ? { monto: nada.monto } : {}),
                    ...paraHoy(envio),
                  },
                ];
          if (nada !== null) rechazados += 1;
          const quedan = ahora.envios.filter((e) => e !== actual);
          puertos.escribir({ envios: envio.tipo === 'abre' && nada !== null ? quedan.map((e) => enLaCaja(e, envio, (respuesta as CajaGuardada).caja.id)) : quedan, rechazos });
        }
      }
      // ⚠️ What waits for a PIN waits for a person: the signal's ladder does not climb for it.
      const quedan = puertos.leer().envios;
      const retenidas = mesasRetenidas(quedan, usuario);
      const restan = porEnviarSolos(quedan.filter((e) => e.usuario === usuario)).some((e) => !retenidas.has(e));
      return { stop: restan ? 'failed' : 'drained', llegaron, rechazados, ...(cortado ? { cortado: true as const } : null) };
    } finally {
      corriendo = false;
    }
  }

  return { drenar };
}
