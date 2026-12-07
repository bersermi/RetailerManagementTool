// ============================================================================
// WHICH OF TWO ROOMS SHE BELONGS IN. Plan task `10.5-iii-a`.
//
// ⚠️ WERA'S DECISION, AS A FUNCTION (`app/src/auth/guard.ts`, plans `5a-iii-a`
// and `5b-i`; Wera Cocina's copy, with a third room, is `cocina/src/auth/guard.ts`):
// the half that decides is pure and pinned by `test/guard.test.ts`; whether the
// router lands there is `_layout.tsx`'s effect, which no check can see (ADR-035
// §2.11) — the phone is its instrument.
//
// Two rooms: the way in (`(auth)`) and the app (`(vecino)`). A neighbour is no
// business's member (ADR-035 §2.7), so nothing is read to decide: a session is
// the whole answer — a shop's owner or a fonda signing in with her Wera login
// lands where any neighbour does. Until the stored session has been LOOKED FOR,
// nobody is moved: acting on "no session yet" is the bug where a signed-in
// person is shown *Entrar* every morning.
//
// ⚠️ SIGNED OUT, SHE IS SENT TO THE OPENING (`(auth)/hola`) — the owner's word of
// 2026-12-07, Wera Cocina's first run: the cow, *Wera* and its line, then *Crear
// cuenta* and *Ya tengo cuenta*, each opening *Entrar* on its half. Both screens are
// the way in (`(auth)`), so she is left alone on either.
// ============================================================================

/** The route group a screen lives in. `null` is anything outside the two. */
export type RouteGroup = 'auth' | 'vecino' | null;

/** Where the app is told to go, or `null` for "stay where you are". */
export type Redirect = '/hola' | '/' | null;

export interface GuardState {
  /** Has the stored session been looked for yet? False on every cold start. */
  readonly ready: boolean;
  readonly hasSession: boolean;
  readonly group: RouteGroup;
}

/** The route to redirect to, or `null` to stay put. */
export function redirectFor({ ready, hasSession, group }: GuardState): Redirect {
  if (!ready) return null;
  if (!hasSession) return group === 'auth' ? null : '/hola';
  return group === 'auth' ? '/' : null;
}

/** The group a set of Expo Router segments is in — the first segment, nothing else. */
export function groupOf(segments: readonly string[]): RouteGroup {
  switch (segments[0]) {
    case '(auth)':
      return 'auth';
    case '(vecino)':
      return 'vecino';
    default:
      return null;
  }
}

/**
 * ⚠️ `10.9c` — A KITCHEN'S PAGE SHE WAS SENT AWAY FROM, TO OPEN ONCE SHE IS IN. A kitchen's link on
 * tu-wera.com opens Itacate on her page (`@/lib/enlaces`); signed out, the rule above sends her to
 * the way in first (the opening, then *Entrar*), and this is the route to go on to instead of `/` once she signs in — a kitchen's page
 * alone, never the tabs or a dish (a dish's page reads a reservation's state that may be gone by then).
 */
export function paraDespues(segments: readonly string[], id: string | readonly string[] | undefined): `/cocina/${string}` | null {
  if (segments.join('/') !== '(vecino)/cocina/[id]') return null;
  const valor = Array.isArray(id) ? id[0] : id;
  return typeof valor === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(valor)
    ? `/cocina/${valor.toLowerCase()}`
    : null;
}
