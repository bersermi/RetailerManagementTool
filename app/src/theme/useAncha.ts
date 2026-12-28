import { useWindowDimensions, type ViewStyle } from 'react-native';

import { columnasDe } from '@/cart/vitrina';
import { LETRA_ENORME, type DensityMode } from '@/theme/density';

// ============================================================================
// The phone's half of the wide window (`@/theme/ventana`): no menu at the left, a sheet
// from edge to edge, the tiles C3's grid has. `useAncha.web.ts` is the computer's.
// ============================================================================

/** Does the menu stand at the left? */
export function useAncha(): boolean {
  return false;
}

/** What a sheet's box adds in a wide window. */
export function useHojaAncha(): ViewStyle | null {
  return null;
}

/** The room a counter leaves at its right for the cart that stands open there. */
export function useLugarDelCarrito(): ViewStyle | null {
  return null;
}

/** Tiles across in Vender, Comprar and Merma: at a phone's largest letters two, or a price and a name do not fit in one. */
export function useColumnas(mode: DensityMode): number {
  const letraEnorme = useWindowDimensions().fontScale > LETRA_ENORME;
  return letraEnorme ? Math.min(2, columnasDe(mode)) : columnasDe(mode);
}

/** How wide the screen in view is drawn. */
export function useAnchoDeColumna(): number {
  return useWindowDimensions().width;
}

/** Is a delivery copied in a table? */
export function useNotaEnTabla(_mode: DensityMode): boolean {
  return false;
}
