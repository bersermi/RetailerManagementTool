import type { ViewStyle } from 'react-native';

// The phone's half of the wide window (`@/theme/ventanaAncha`): no menu at the left, a
// sheet from edge to edge. `useAncha.web.ts` is the computer's.

/** Does the menu stand at the left? */
export function useAncha(): boolean {
  return false;
}

/** What a sheet's box adds in a wide window. */
export function useHojaAncha(): ViewStyle | null {
  return null;
}
