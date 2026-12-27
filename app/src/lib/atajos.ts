// ============================================================================
// A COUNTER'S KEYS (card wera-mx/pendientes#66). A phone has none: `atajos.web.ts` is the computer's half.
// ============================================================================

import type { RefObject } from 'react';
import type { TextInput } from 'react-native';

export interface Atajo {
  readonly key: string;
  /** Where the hand is: in the search box, in another box, or in none. */
  readonly donde: 'buscador' | 'otra' | 'fuera';
  /** She walks the buttons with Tab, and there Enter is the button's. */
  readonly conTab: boolean;
}

/**
 * The keys of the counter in front, and its search box always ready: it holds the cursor when the counter
 * opens, and a letter typed anywhere else lands in it. `activo` is false while something is over the counter.
 */
export function useAtajos(_activo: boolean, _caja: RefObject<TextInput | null>, _fn: (atajo: Atajo) => boolean): void {}
