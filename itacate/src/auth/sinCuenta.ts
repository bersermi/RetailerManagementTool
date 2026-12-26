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
// ⚠️ `10.9p-ii-b` (wera-mx/pendientes#14): SAVING IT. Google, Apple or her address is put ON
// THE SAME LOGIN — same id, so her stamps, prizes and kitchens are where they were
// (`guardadoDe`). When that Google, Apple or address already has an account of its own,
// nothing is changed and she is shown the way to it (`yaTiene`): *Ya tengo cuenta* joins
// this phone's into it (`@/api/cuenta`).
//
// ⚠️ PURE, so `test/sinCuenta.test.ts` reads it; the call is in `AuthProvider`.
// ============================================================================

import { FULL_NAME_KEY } from '@/auth/credentials';
import { authErrorKey, authErrorMessage } from '@/auth/errors';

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

/** What saving did: saved, nothing (she closed the browser or the sheet), an account already there, or why not. */
export type Guardado =
  | { readonly kind: 'guardada' }
  | { readonly kind: 'cancelada' }
  | { readonly kind: 'yaTiene' }
  | { readonly kind: 'problema'; readonly mensaje: string };

/** The refusals that say *this Google, Apple or address has an account already*. */
const YA_TIENE: ReadonlySet<string> = new Set(['identity_already_exists', 'email_exists', 'user_already_exists']);

/**
 * What an answer to saving means. `sinPalabra` is said when this app has no sentence for the refusal: it names
 * the button she tapped and the way that still works.
 */
export function guardadoDe(error: unknown, sinPalabra: string): Guardado {
  if (error === null || error === undefined) return { kind: 'guardada' };
  const code = typeof error === 'object' ? (error as { code?: unknown }).code : undefined;
  if (typeof code === 'string' && YA_TIENE.has(code)) return { kind: 'yaTiene' };
  return { kind: 'problema', mensaje: authErrorKey(error) === 'unknown' ? sinPalabra : authErrorMessage(error) };
}

/** As much of a login as `nombrePorEscribir` reads. */
export interface ConIdentidades {
  readonly user_metadata?: Readonly<Record<string, unknown>> | null;
  readonly identities?: readonly { readonly identity_data?: Readonly<Record<string, unknown>> | null }[] | null;
}

/**
 * ⚠️ THE NAME GOOGLE GAVE IS NOT ON THE LOGIN AFTER A LINK (measured 2026-12-26 on the local auth server): signing in
 * writes it to `user_metadata`, linking leaves it on the identity alone — and a kitchen reads her name from the
 * login (`auth_full_name`, `0034`). So the app writes it: this is that name, or `null` when the login has one already
 * or no identity carries any.
 */
export function nombrePorEscribir(user: ConIdentidades | null | undefined): string | null {
  const tiene = user?.user_metadata?.[FULL_NAME_KEY];
  if (typeof tiene === 'string' && tiene.trim() !== '') return null;
  for (const identidad of user?.identities ?? []) {
    for (const clave of [FULL_NAME_KEY, 'name']) {
      const nombre = identidad.identity_data?.[clave];
      if (typeof nombre === 'string' && nombre.trim() !== '') return nombre.replace(/\s+/g, ' ').trim();
    }
  }
  return null;
}
