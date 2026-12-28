// ============================================================================
// WHAT SHE MAY DO AT THIS KITCHEN, AS A CONTRACT WITH POSTGRES. Card 153 of the board, on `0121`:
// `my_powers` (what her post does) and `allow_once` (the PIN of whoever runs the kitchen, on the
// same device, for one thing). The database decides; this draws no door it would refuse.
//
// ⚠️ TWO QUESTIONS, NEVER ONE. `powers` says what a POST may do, and with Wera's switch `equipo` off
// it answers `si` to everything, as before there were posts: so it never opens what is the OWNER'S.
// Those three (promotions and card, numbers, team) are asked of `llevaDe`: her role, and what the
// owner lets her manager do.
//
// ⚠️ A PERMISSION IS FOR ONE THING: the refund, the discount or the order it names, up to its
// amount. It is never kept here, and the PIN is forgotten as soon as it is sent.
// ============================================================================

import { apiErrorKey, apiErrorMessage } from '@/api/errors';
import { pesosText } from '@/api/listing';
import type { Rol } from '@/api/equipo';
import type { Equipo, Miembro, Reglas } from '@/api/personas';
import type { Servicio } from '@/api/servicios';
import { ES } from '@/strings';

export const ALLOW_ONCE = 'allow_once';

/** What a post may do or not (`servicio.post_powers`). */
export const COSAS = ['pedir', 'cobrar', 'devolver', 'descuento', 'comandas', 'agotar', 'caja', 'movimiento', 'cajon', 'compras', 'publicar', 'insumos', 'ver_esperado', 'historial', 'menu'] as const;
export type Cosa = (typeof COSAS)[number];

/** `pin`: with permission. `domicilio`: only of an order to be delivered. `turno`: her turn has not arrived yet. */
export type Puede = 'si' | 'pin' | 'domicilio' | 'no' | 'turno';
export type Poderes = Readonly<Record<Cosa, Puede>> & {
  /** The team is offered: only then is a yes an answer, and not what everybody gets. */
  readonly seOfrece?: boolean;
};

export const PODERES_KEY = ['cocina', 'poderes'] as const;
export function poderesKey(userId: string | null, kitchenId: string | null, turno: string | null = null): readonly unknown[] {
  return [...PODERES_KEY, userId ?? '', kitchenId ?? '', turno ?? ''];
}

/** The last read of a person at the kitchen's own device, whatever turn it was in: kept for when nobody can be asked. */
export const poderesDePersonaKey = (userId: string | null, kitchenId: string | null, persona: string): readonly unknown[] => poderesKey(userId, kitchenId, `persona:${persona}`);

/**
 * What she may do at the kitchen's own device while hers cannot be read: what the device does by itself, without what was last read as
 * not hers. ⚠️ Never more than the device's: she went in by her name alone, and it may not be her.
 */
export function mientrasSeLeen(suyos: Poderes | undefined, delAparato: Poderes | undefined): Poderes | undefined {
  if (suyos === undefined || delAparato === undefined) return delAparato ?? suyos;
  return { ...delAparato, ...(Object.fromEntries(COSAS.map((c) => [c, suyos[c] === 'no' ? 'no' : delAparato[c]])) as unknown as Poderes) };
}

/** `0149`'s: a database that does not name them asks nobody. */
const NUEVAS: readonly Cosa[] = ['publicar', 'insumos'];
const PUEDEN: readonly unknown[] = ['si', 'pin', 'domicilio', 'no', 'turno'];

/** `my_powers`' answer, or `undefined`: one not understood is not a yes. A thing it does not name is a no. */
export function poderesFrom(data: unknown): Poderes | undefined {
  const powers = typeof data === 'object' && data !== null ? (data as { powers?: unknown }).powers : undefined;
  if (typeof powers !== 'object' || powers === null || Array.isArray(powers)) return undefined;
  const dice = powers as Record<string, unknown>;
  const cosas = Object.fromEntries(COSAS.map((c) => [c, PUEDEN.includes(dice[c]) ? dice[c] : NUEVAS.includes(c) && !(c in dice) ? 'si' : 'no'])) as unknown as Poderes;
  return (data as { offered?: unknown }).offered === true ? { ...cosas, seOfrece: true } : cosas;
}

/**
 * Whether she runs the kitchen, or the place where she works: her role; or, for a manager of some places alone — whom the shared
 * rule counts among the staff (`0144`) —, what `my_powers` says while the team is offered.
 */
export function llevaSuLugar(rol: Rol | null | undefined, poderes: Poderes | undefined, cosa: 'historial' | 'menu'): boolean {
  return rol === 'owner' || rol === 'manager' || (rol === 'staff' && poderes?.seOfrece === true && poderes[cosa] === 'si');
}

/** The owner's: every one, asked of nobody. */
export const TODO_SI: Poderes = Object.fromEntries(COSAS.map((c) => [c, 'si'])) as unknown as Poderes;

/** Whether its button is drawn: with a PIN too, since who may allow it is asked when it is pressed. */
export function seDibuja(poderes: Poderes | undefined, cosa: Cosa, aDomicilio = false): boolean {
  const puede = poderes?.[cosa] ?? 'no';
  return puede === 'domicilio' ? aDomicilio : puede !== 'no';
}

/** Whether to offer it. ⚠️ Not read, it is offered: the database decides, and what it refuses is said. */
export function sePuede(poderes: Poderes | undefined, cosa: Cosa, aDomicilio = false): boolean {
  return poderes === undefined || seDibuja(poderes, cosa, aDomicilio);
}

/**
 * Whether her post works with it: only that is drawn for her, on *Hoy* and in the menu, and several posts add up. ⚠️ With no posts, or
 * unread, all of it. `usaComandas`: the kitchen's screen is in use, so who cooks needs no list of orders beside it.
 */
export function leToca(poderes: Poderes | undefined, que: Servicio | 'ofertas', usaComandas: boolean): boolean {
  switch (que) {
    case 'ofertas':
      return sePuede(poderes, 'publicar');
    case 'tarjeta':
      return sePuede(poderes, 'cobrar');
    case 'pedidos':
      return sePuede(poderes, 'pedir') || sePuede(poderes, 'cobrar', true) || (!usaComandas && sePuede(poderes, 'comandas'));
    case 'caja':
      return sePuede(poderes, 'caja');
    case 'insumos':
      return sePuede(poderes, 'insumos');
    case 'mesas':
      return sePuede(poderes, 'pedir');
    case 'comandas':
      return sePuede(poderes, 'comandas');
    case 'menu':
      return sePuede(poderes, 'agotar');
    default:
      return true;
  }
}

/** Whether her post works with the orders, and so reads what each one owes (`0151`'s `must_read_orders`). ⚠️ Unread, the database decides. */
export function veLosPedidos(poderes: Poderes | undefined): boolean {
  return sePuede(poderes, 'pedir') || sePuede(poderes, 'cobrar', true) || sePuede(poderes, 'comandas');
}

// ----------------------------------------------------------------------------
// What is the owner's, and what she lets her manager do
// ----------------------------------------------------------------------------

export interface Lleva {
  readonly duena: boolean;
  /** Promotions and the loyalty card. */
  readonly promociones: boolean;
  readonly numeros: boolean;
}

export const NADA_LLEVA: Lleva = { duena: false, promociones: false, numeros: false };

/** `undefined` while it is not known: nothing of it is drawn, and nobody is sent away. */
export function llevaDe(rol: Rol | null | undefined, reglas: Reglas | undefined, sinLeer = false): Lleva | undefined {
  if (rol === undefined) return undefined;
  if (rol === 'owner') return { duena: true, promociones: true, numeros: true };
  if (rol !== 'manager') return NADA_LLEVA;
  if (reglas === undefined) return sinLeer ? NADA_LLEVA : undefined;
  return { duena: false, promociones: reglas.promociones, numeros: reglas.numeros };
}

// ----------------------------------------------------------------------------
// One permission, with a PIN
// ----------------------------------------------------------------------------

/** It needs the PIN of whoever runs the kitchen: `allow_once`, then the same again. */
export const PIDE_PIN = 'TD038';
/** Her post does not do that. */
export const NO_ES_DE_SU_PUESTO = 'TD040';

export function noEsDeSuPuesto(thrown: unknown): boolean {
  return typeof thrown === 'object' && thrown !== null && (thrown as { code?: unknown }).code === NO_ES_DE_SU_PUESTO;
}

export interface Permiso {
  readonly que: 'devolver' | 'descuento' | 'movimiento' | 'cajon';
  /** ⚠️ THE IDS THE ACTION ITSELF SENDS: of the refund, the discount, the order cancelled or its lines. */
  readonly de: readonly string[];
  /** Up to how much, in centavos, as she saw it. */
  readonly monto?: number;
}

export type RespuestaDePermiso =
  | { readonly si: true; readonly por: string }
  | { readonly si: false; readonly porQue: 'no_puede' | 'sin_pin' | 'cerrado' | 'otra_sucursal' | 'pin'; readonly quedan: number | null };

export function pidePin(thrown: unknown): boolean {
  return typeof thrown === 'object' && thrown !== null && (thrown as { code?: unknown }).code === PIDE_PIN;
}

export function permisoPayload(p: Permiso, personaId: string, pin: string): Record<string, unknown> {
  return { person_id: personaId, pin, what: p.que, targets: p.de, ...(p.monto === undefined ? {} : { amount: pesosText(p.monto) }) };
}

export function respuestaFrom(data: unknown): RespuestaDePermiso | undefined {
  if (typeof data !== 'object' || data === null) return undefined;
  const r = data as { allowed?: unknown; by?: unknown; why?: unknown; tries_left?: unknown };
  if (r.allowed === true) return { si: true, por: typeof r.by === 'string' ? r.by : '' };
  if (r.allowed !== false) return undefined;
  const porQue = r.why === 'no_puede' || r.why === 'sin_pin' || r.why === 'cerrado' || r.why === 'otra_sucursal' ? r.why : 'pin';
  return { si: false, porQue, quedan: typeof r.tries_left === 'number' ? r.tries_left : null };
}

/** Why it was not allowed, said with her name. */
export function porQueNo(r: Extract<RespuestaDePermiso, { si: false }>, nombre: string): string {
  const t = ES.permiso;
  if (r.porQue === 'no_puede') return t.noPuede(nombre);
  if (r.porQue === 'sin_pin') return t.sinPin(nombre);
  if (r.porQue === 'cerrado') return t.cerrado(nombre);
  if (r.porQue === 'otra_sucursal') return t.otraSucursal(nombre);
  return r.quedan === null || 2 < r.quedan ? t.pinMal : t.quedan(r.quedan);
}

/** What failed before the PIN was tried: no signal, or something this build got wrong. */
export function permisoErrorMessage(thrown: unknown): string {
  return apiErrorKey(thrown) === 'revisar' ? ES.permiso.noSePudo : apiErrorMessage(thrown);
}

/** Who may allow it, and has a PIN to do it with. */
export function quienAutoriza(equipo: Equipo | undefined): readonly Miembro[] {
  return (equipo?.personas ?? []).filter((p) => p.nivel !== 'staff' && p.conPin);
}
