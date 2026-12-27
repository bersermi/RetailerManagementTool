// ============================================================================
// THE COUNTER'S COMPUTER, AS A CONTRACT WITH POSTGRES (`0139`, cards wera-mx/pendientes#50 and #52):
// it shows six digits, the owner types them on her phone, and it hands over and publishes as a
// helper until she closes it. Wera Tienda's (`app/src/api/counter.ts`), over the same functions.
// What each answer means, pure: `test/computadoras.test.ts` reads it.
//
// ⚠️ ONE OPENING IS ONE LOGIN. A closed computer signs in again to be given another number, so
// what it handed over stays under whoever opened it that time.
// ============================================================================

import type { Rol } from '@/api/equipo';
import { apiErrorMessage } from '@/api/errors';
import { ES } from '@/strings';

export const MY_COUNTER = 'my_counter';
export const ASK_COUNTER_NUMBER = 'ask_counter_number';
export const OPEN_COUNTER = 'open_counter';
export const COUNTERS_OF = 'counters_of';
export const CLOSE_COUNTER = 'close_counter';

export const COMPUTADORAS_KEY = ['cocina', 'computadoras'] as const;
export const MI_MOSTRADOR_KEY = ['cocina', 'mostrador'] as const;

/** How often the computer asks: while its number waits, and while it is open. */
export const ESPERA_MS = 3_000;
export const ABIERTA_MS = 60_000;
/** How often the phone reads the open ones while their rows are on screen: what one just sold is said at once. */
export const COMPUTADORAS_CADA_MS = 15_000;

export type EstadoMostrador =
  | { readonly estado: 'espera'; readonly numero: string }
  | { readonly estado: 'abierta'; readonly quien: string | null; readonly desde: string }
  | { readonly estado: 'cerrada' }
  /** It has no live number: none asked yet, or its ten minutes ended. */
  | { readonly estado: 'ninguna' };

export function mostradorFrom(data: unknown): EstadoMostrador {
  const a = (typeof data === 'object' && data !== null ? data : {}) as Record<string, unknown>;
  if (a.state === 'espera' && typeof a.number === 'string') return { estado: 'espera', numero: a.number };
  if (a.state === 'abierta' && typeof a.opened_at === 'string') {
    return { estado: 'abierta', quien: nombreDe(a.opened_by), desde: a.opened_at };
  }
  if (a.state === 'cerrada' || a.state === 'ninguna') return { estado: a.state };
  throw new Error('the counter answered something this app does not know');
}

/** One computer open at her kitchen, as `counters_of` sends it. `id` is its row's `user_id` among the members. */
export interface ComputadoraRow {
  readonly id: string;
  readonly opened_by: string | null;
  readonly opened_at: string;
  readonly last_used_at: string | null;
}

export function abrirArgs(locationId: string, escrito: string): { readonly p_location_id: string; readonly p_number: string } {
  return { p_location_id: locationId, p_number: soloDigitos(escrito) };
}

export function computadorasArgs(kitchenId: string): { readonly p_workspace_id: string } {
  return { p_workspace_id: kitchenId };
}

export function cerrarArgs(id: string): { readonly p_id: string } {
  return { p_id: id };
}

/** Did the number open one? `false` is a number nobody shows: mistyped, spent, or its ten minutes ended. */
export function abrioFrom(data: unknown): boolean {
  return (data as { result?: unknown } | null)?.result === 'abierta';
}

/** What she typed, at most six digits. */
export function soloDigitos(escrito: string): string {
  return escrito.replace(/\D/g, '').slice(0, 6);
}

/** *482 915*, as both screens show it. */
export function numeroAgrupado(numero: string): string {
  return numero.length > 3 ? `${numero.slice(0, 3)} ${numero.slice(3)}` : numero;
}

/**
 * Why a number opened nothing, in words: `null` is one nobody shows. ⚠️ `TD028` is twenty wrong
 * ones in ten minutes — trying again is what to avoid.
 */
export function noAbreMessage(thrown: unknown): string {
  if (thrown === null) return ES.computadoras.noValido;
  return (thrown as { code?: unknown }).code === 'TD028' ? ES.computadoras.esperar : apiErrorMessage(thrown);
}

/** Who opens and closes them: whoever runs the kitchen, as `open_counter`, `counters_of` and `close_counter` ask. */
export function abreComputadoras(rol: Rol | null | undefined): boolean {
  return rol === 'owner' || rol === 'manager';
}

/** The people of a list of members, without its computers: they have rows of their own. */
export function sinComputadoras<Row extends { readonly user_id: string }>(
  rows: readonly Row[] | undefined,
  computadoras: readonly ComputadoraRow[],
): readonly Row[] | undefined {
  const suyas = new Set(computadoras.map((una) => una.id));
  return rows?.filter((row) => !suyas.has(row.user_id));
}

export function nombreDe(nombre: unknown): string | null {
  return typeof nombre === 'string' && nombre.trim() !== '' ? nombre.trim() : null;
}
