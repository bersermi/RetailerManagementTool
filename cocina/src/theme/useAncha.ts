import { Platform, useWindowDimensions, type ViewStyle } from 'react-native';

import { hojaAncha, tabletaAncha } from '@/theme/ventanaAncha';

// The device's half of the wide window (`@/theme/ventanaAncha`): an Android tablet lying down has the
// computer's frame. ⚠️ An iPhone never, and an iPad is the owner's own decision: Apple does not let the
// app stop offering it once it has. `useAncha.web.ts` is the computer's.

/** Does the menu stand at the left? */
export function useAncha(): boolean {
  const { width, height } = useWindowDimensions();
  return Platform.OS === 'android' && tabletaAncha(width, height);
}

/** What a sheet's box adds in a wide window. */
export function useHojaAncha(): ViewStyle | null {
  const ancha = useAncha();
  const { height } = useWindowDimensions();
  return ancha ? hojaAncha(height) : null;
}
