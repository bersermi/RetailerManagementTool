// ============================================================================
// IN WITH NO ACCOUNT. Plan task `10.9p-ii-a` (the owner's yes of 2026-12-24; card
// wera-mx/pendientes#13).
//
// *Empezar* asks nothing: the phone gets A LOGIN WITH NO DATA (Supabase's anonymous
// sign-in) — a real login, with an id and a session, so every wall, every read and her
// loyalty card work as they do for anyone. What it may not do is the database's
// (`0110`: reserve, open a business — `TD033`), never this app's.
//
// ⚠️ THE SWITCH IS THE HOSTED PROJECT'S (anonymous sign-ins; the owner's hands). With it
// off, or when too many started from her carrier's address within the hour, *Empezar*
// opens *Crear cuenta* — the way in there was before — instead of an error: a new
// neighbour is never left at a closed door. ⚠️ Nothing else falls back: with no signal
// a form would fail the same, so the first screen says so and stays.
//
// ⚠️ PURE, so `test/sinCuenta.test.ts` reads it; the call is in `AuthProvider`.
// ============================================================================

import { authErrorMessage } from '@/auth/errors';

/** As much of a login as this reads. */
export interface ConDatos {
  readonly is_anonymous?: boolean | null;
}

/** Whether this login has no data: nothing saved, so it lives on this phone alone. */
export function sinDatos(user: ConDatos | null | undefined): boolean {
  return user?.is_anonymous === true;
}

/** What *Empezar* did: she is in, she goes to *Crear cuenta*, or she is told why not. */
export type Entrada =
  | { readonly kind: 'dentro' }
  | { readonly kind: 'crear' }
  | { readonly kind: 'problema'; readonly mensaje: string };

/** The refusals that say *not without an account, not now* — and nothing about her or her signal. */
const CON_CUENTA: ReadonlySet<string> = new Set(['anonymous_provider_disabled', 'signup_disabled', 'over_request_rate_limit']);

/** What an answer to the anonymous sign-in means. Takes `unknown`: a dead link throws a `TypeError`. */
export function entradaDe(error: unknown): Entrada {
  if (error === null || error === undefined) return { kind: 'dentro' };
  const code = typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  if (typeof code === 'string' && CON_CUENTA.has(code)) return { kind: 'crear' };
  return { kind: 'problema', mensaje: authErrorMessage(error) };
}
