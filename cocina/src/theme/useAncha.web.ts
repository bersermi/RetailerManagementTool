import { useWindowDimensions, type ViewStyle } from 'react-native';

import { ESQUINA } from '@/theme/density';
import { HOJA_ANCHO, aireBajoLaHoja, esAncha } from '@/theme/ventanaAncha';

export function useAncha(): boolean {
  return esAncha(useWindowDimensions().width);
}

export function useHojaAncha(): ViewStyle | null {
  const { width, height } = useWindowDimensions();
  if (!esAncha(width)) return null;
  return {
    alignSelf: 'center',
    width: '100%',
    maxWidth: HOJA_ANCHO,
    marginBottom: aireBajoLaHoja(height),
    borderBottomLeftRadius: ESQUINA.hoja,
    borderBottomRightRadius: ESQUINA.hoja,
    overflow: 'hidden',
  };
}
