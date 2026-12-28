import type { NombreIcono } from '@/marca/glifos';

import { seDibuja, type Cosa, type Poderes } from '@/api/poderes';
import { ES } from '@/strings';

// ============================================================================
// WERA COCINA'S TAB BAR, AS DATA. Plan task `10.5-v-c-i`, the owner's ruling of
// 2026-11-05 (the family-shell page's calls 1 and 4) — four tabs at most, each with its
// word, and THE TWO ENDS NEVER MOVE; a tab appears only when its feature ships. ⚠️ Since
// his arrangement A (2026-11-16) the bar is *Hoy · Apartados · Mi cocina* for every
// kitchen: a service is a tile on *Hoy* and its own screen, never a tab — *Clientes* left
// the data with `10.9a-ii`. Its twin is Itacate's (`itacate/src/navigation/pestanas.ts`, `10.5-v-b`).
//
// ⚠️ DATA AND NOT JSX, as Wera's tabs are (`app/src/navigation/tabs.ts`): the suite
// reads the order, the words and the glyphs (`test/pestanas.test.ts`) — a misspelt
// glyph is a blank square on the bar, which nothing else would see. A tab that
// is not here yet names the row that brings it; the bar draws only `EN_USO`, and the
// folder `(cocina)/(tabs)/` holds exactly their screens, so no route appears as a tab
// by accident. ⚠️ *Tus ofertas* is a room, not a tab (the page's rule 3: a card
// before a room, a room before a tab): it is pushed over the tabs from *Hoy*.
// ============================================================================

/** A glyph of the icon set the bar draws with. */
type Glifo = NombreIcono;

export interface Pestana {
  /** The screen's file in `(cocina)/(tabs)/`, without `.tsx`. */
  readonly ruta: 'index' | 'apartados' | 'mi-cocina';
  readonly label: string;
  readonly icono: Glifo;
  /** The plan row that brings it, or `null` once it has shipped. */
  readonly llega: string | null;
  /** Card 153: drawn for whose post does any of these; left out, for everybody. */
  readonly necesita?: readonly Cosa[];
}

export const PESTANAS: readonly Pestana[] = [
  // A sun: her day — what is on offer now, and the one action, publishing.
  { ruta: 'index', label: ES.pestanas.hoy, icono: 'white-balance-sunny', llega: null },
  // A ticket: what neighbours reserved, to hand over with its code — in use since `10.5b-iv-a`.
  { ruta: 'apartados', label: ES.pestanas.apartados, icono: 'ticket-confirmation-outline', llega: null, necesita: ['pedir', 'cobrar', 'comandas'] },
  // A shop front: what she sets once — her page, where she hands food over, her trade, her account.
  { ruta: 'mi-cocina', label: ES.pestanas.miCocina, icono: 'storefront-outline', llega: null },
];

/** The tabs the bar draws today, in their order. */
export const EN_USO: readonly Pestana[] = PESTANAS.filter((pestana) => pestana.llega === null);

/**
 * Card 153: the tabs of who has this post, in their order. ⚠️ Unread, all of them: a tab taken away from someone
 * who works with it is worse than one too many, and the database decides what each does.
 */
export function pestanasPara(poderes: Poderes | undefined, todas: readonly Pestana[] = EN_USO): readonly Pestana[] {
  if (poderes === undefined) return todas;
  return todas.filter(({ necesita }) => necesita === undefined || necesita.some((cosa) => seDibuja(poderes, cosa, true)));
}

/** The tab a route of the bar is, or `null` for a route that is not one. */
export function pestanaDe(ruta: string): Pestana | null {
  return EN_USO.find((pestana) => pestana.ruta === ruta) ?? null;
}
