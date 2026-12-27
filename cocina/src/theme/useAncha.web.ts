import { useWindowDimensions, type ViewStyle } from 'react-native';

import { esAncha, hojaAncha } from '@/theme/ventanaAncha';

export function useAncha(): boolean {
  return esAncha(useWindowDimensions().width);
}

export function useHojaAncha(): ViewStyle | null {
  const { width, height } = useWindowDimensions();
  return esAncha(width) ? hojaAncha(height) : null;
}
