// ============================================================================
// THIS PHONE'S LOGIN WITH NO DATA, JOINED INTO THE ACCOUNT SHE ALREADY HAD — A CONTRACT WITH
// POSTGRES. Plan task `10.9p-ii-b` (wera-mx/pendientes#14), on `0110`.
//
// ⚠️ TWO CALLS, ONE ON EACH SIDE OF THE SIGN-IN: `make_join_token` while the login with no data
// is still in, `join_my_account` once her saved one is. The token is all that ties the two, so
// it is kept on the phone (`@/lib/union`) until the database has answered it.
// ⚠️ ASKED AGAIN, IT REPEATS ITS ANSWER: a call whose reply was lost is safe to send again.
//
// PURE. `test/union.test.ts` holds the names and the answer's keys to `0110`'s text.
// ============================================================================

export const MAKE_JOIN_TOKEN = 'make_join_token';
export const JOIN_MY_ACCOUNT = 'join_my_account';
/** Plan task `10.9p-iii`: when the app asks her to save her account. */
export const MY_WALL = 'my_wall';

export interface JoinArgs {
  readonly p_token: string;
}

export function joinArgs(token: string): JoinArgs {
  return { p_token: token };
}

/** What the join moved: `stamps` put on her cards, `won` the prizes they completed, `prizes` all she has to claim now. */
export interface Union {
  readonly result: 'juntada' | 'no_valido' | 'ya_guardada';
  readonly kitchens: number;
  readonly stamps: number;
  readonly won: number;
  readonly prizes: number;
  readonly follows: number;
}

const objeto = (value: unknown): Record<string, unknown> | null =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? (value as Record<string, unknown>) : null;

const cuenta = (value: unknown): number => (typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0);

/** The token, or `null` when the answer cannot be read — then she is not signed out of what she has. */
export function tokenFrom(data: unknown): string | null {
  const token = objeto(data)?.token;
  return typeof token === 'string' && /^[0-9a-f]{64}$/.test(token) ? token : null;
}

export function unionFrom(data: unknown): Union | null {
  const row = objeto(data);
  const result = row?.result;
  if (row === null || (result !== 'juntada' && result !== 'no_valido' && result !== 'ya_guardada')) return null;
  return {
    result,
    kitchens: cuenta(row.kitchens),
    stamps: cuenta(row.stamps),
    won: cuenta(row.won),
    prizes: cuenta(row.prizes),
    follows: cuenta(row.follows),
  };
}

/** When this login is asked for an account, or `null` for one that is saved. `undefined`: an answer nobody can read. */
export function pideFrom(data: unknown): string | null | undefined {
  const row = objeto(data);
  if (row?.saved === true) return null;
  const pide = row?.asks_at;
  return row?.saved === false && typeof pide === 'string' && !Number.isNaN(Date.parse(pide)) ? pide : undefined;
}

/** Whether anything of this phone's was there to join — an empty login says nothing worth a screen. */
export function juntoAlgo(union: Union): boolean {
  return union.result === 'juntada' && (union.kitchens > 0 || union.follows > 0);
}
