// ============================================================================
// WHAT STAYS UNDER THE SCREEN SHE SEES — and what «back» can therefore reach.
//
// ⚠️⚠️ WHY (wera-mx/pendientes#236, 2026-12-27). The first slide on *Cobrar*, *Registrar* or
// *Tirar* after signing in did not charge: the iPhone took it as «back». Two things met:
//
//   · `router.replace` changes the TOP page only. *Hola* pushes *Entrar*, the guard replaces
//     *Entrar* with the shop, and *Hola* stayed underneath: `[hola, (tabs)]`. Signing out from
//     Ajustes left the shop under *Hola* the same way, so each time round added a page.
//   · Since iOS 26 «back» is a slide that starts ANYWHERE on the screen, not at its edge
//     (`react-native-screens`, `isFullScreenSwipeEffectivelyEnabled`), whenever there is a page
//     to go back to. The slide that charges is the same movement.
//
// So the shop has nothing under it (this file, asked by `app/_layout.tsx` after every move), and
// its page does not take the gesture at all (`gestureEnabled: false` there). Either is enough for
// the slide; the first is also what Android's back button needs.
// ============================================================================

/** The pages before the shop: signing in, and choosing one. */
function lado(name: string): 'auth' | 'onboarding' | null {
  if (name.startsWith('(auth)') || name.startsWith('auth/')) return 'auth';
  return name.startsWith('(onboarding)') ? 'onboarding' : null;
}

/**
 * The pages that may stay, the one she sees last — or `null` when nothing has to leave.
 * The shop stays alone; a page over the shop keeps the shop and loses the way in; and a page of
 * the way in keeps only those of its own side, so *Entrar* still goes back to *Hola*.
 */
export function paginasQueSeQuedan<R extends { readonly name: string }>(routes: readonly R[]): R[] | null {
  const top = routes[routes.length - 1];
  if (top === undefined) return null;
  const stay = routes.filter((route) => route === top || (top.name !== '(tabs)' && lado(route.name) === lado(top.name)));
  return stay.length === routes.length ? null : stay;
}
