// ============================================================================
// The computer's half of `useAncha.ts`: the window asked, by `@/theme/ventana`'s one rule.
// ============================================================================

import { usePathname } from 'expo-router';
import { useWindowDimensions, type ViewStyle } from 'react-native';

import { columnasDe } from '@/cart/vitrina';
import { ESQUINA, type DensityMode } from '@/theme/density';
import { CARRITO_ANCHO, HOJA_ANCHO, aireBajoLaHoja, anchoDeColumna, cabeLaNota, columnasAnchas, esAncha } from '@/theme/ventana';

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

export function useLugarDelCarrito(): ViewStyle | null {
  return esAncha(useWindowDimensions().width) ? { paddingRight: CARRITO_ANCHO } : null;
}

export function useColumnas(mode: DensityMode): number {
  const { width } = useWindowDimensions();
  const telefono = columnasDe(mode);
  return esAncha(width) ? columnasAnchas(width, mode, telefono) : telefono;
}

export function useAnchoDeColumna(): number {
  return anchoDeColumna(useWindowDimensions().width, usePathname(), true);
}

export function useNotaEnTabla(mode: DensityMode): boolean {
  return cabeLaNota(useWindowDimensions().width, mode);
}
