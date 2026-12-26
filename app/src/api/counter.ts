// ============================================================================
// THE COUNTER'S COMPUTER (`0114`, card wera-mx/pendientes#50): it shows six digits, an Encargado
// or the Dueño types them on her phone, and it sells as an Empleado until one of them closes it.
// What each answer means, pure: `test/api-counter.test.ts` reads it.
//
// ⚠️ ONE OPENING IS ONE LOGIN. A closed computer signs in again to be given another number, so
// what it sold stays under whoever opened it that time.
// ============================================================================

import { nonBlank } from '@/api/members';

export const MY_COUNTER = 'my_counter';
export const ASK_COUNTER_NUMBER = 'ask_counter_number';
export const OPEN_COUNTER = 'open_counter';
export const COUNTERS_OF = 'counters_of';
export const CLOSE_COUNTER = 'close_counter';

export const COUNTERS_KEY = ['workspace', 'counters'] as const;
export const MY_COUNTER_KEY = ['counter', 'mine'] as const;

/** How often the computer asks: while its number waits, and while it is open. */
export const ESPERA_MS = 3_000;
export const ABIERTA_MS = 60_000;

export type CounterState =
  | { readonly state: 'espera'; readonly number: string }
  | { readonly state: 'abierta'; readonly openedBy: string | null; readonly openedAt: string }
  | { readonly state: 'cerrada' }
  /** It has no live number: none asked yet, or its ten minutes ended. */
  | { readonly state: 'ninguna' };

export function counterFrom(answer: unknown): CounterState {
  const a = (typeof answer === 'object' && answer !== null ? answer : {}) as Record<string, unknown>;
  if (a.state === 'espera' && typeof a.number === 'string') return { state: 'espera', number: a.number };
  if (a.state === 'abierta' && typeof a.opened_at === 'string') {
    return { state: 'abierta', openedBy: typeof a.opened_by === 'string' ? a.opened_by : null, openedAt: a.opened_at };
  }
  if (a.state === 'cerrada' || a.state === 'ninguna') return { state: a.state };
  throw new Error('the counter answered something this app does not know');
}

/** One computer open at the shop, as `counters_of` sends it. `id` is its row's `user_id` among the members. */
export interface CounterRow {
  readonly id: string;
  readonly opened_by: string | null;
  readonly opened_at: string;
  readonly last_sale_at: string | null;
}

export function openCounterArgs(locationId: string, typed: string): { readonly p_location_id: string; readonly p_number: string } {
  return { p_location_id: locationId, p_number: onlyDigits(typed) };
}

export function countersArgs(workspaceId: string): { readonly p_workspace_id: string } {
  return { p_workspace_id: workspaceId };
}

export function closeCounterArgs(id: string): { readonly p_id: string } {
  return { p_id: id };
}

/** Did the number open one? `false` is a number nobody shows: mistyped, spent, or its ten minutes ended. */
export function openedFrom(answer: unknown): boolean {
  return (answer as { result?: unknown } | null)?.result === 'abierta';
}

/** What she typed, at most six digits. */
export function onlyDigits(typed: string): string {
  return typed.replace(/\D/g, '').slice(0, 6);
}

/** *482 915*, as both screens show it. */
export function groupedNumber(number: string): string {
  return number.length > 3 ? `${number.slice(0, 3)} ${number.slice(3)}` : number;
}

/** ⚠️ `TD028`: twenty wrong numbers in ten minutes. `@/api/errors` has no sentence for it, and trying again is what to avoid. */
export function tooManyNumbers(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === 'TD028';
}

/** The people of a list of members, without its computers: they have a list of their own. */
export function withoutCounters<Row extends { readonly user_id: string }>(
  members: readonly Row[] | undefined,
  counters: readonly CounterRow[],
): readonly Row[] | undefined {
  const theirs = new Set(counters.map((one) => one.id));
  return members?.filter((row) => !theirs.has(row.user_id));
}

/** Who opened it, or `null` for somebody with no name kept. */
export function openerOf(name: string | null): string | null {
  return name === null ? null : nonBlank(name) ?? null;
}
