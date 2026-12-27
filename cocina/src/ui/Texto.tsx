import { Platform, StyleSheet, Text as TextoDelTelefono, useWindowDimensions, type TextProps } from 'react-native';

import { escalaDelTexto, renglonEntero } from '@/theme/renglon';

// ============================================================================
// EVERY TEXT OF WERA COCINA. Card 198, 2026-12-27. `Text` comes from here and
// never from `react-native`: `test/renglon.test.ts` holds it.
//
// It is the phone's own `Text`, untouched, on Android and on a computer. On an
// iPhone it is too, except at a changed size of letter, where its line is made a
// whole number of points so that the last one is not cut (`@/theme/renglon`).
// ============================================================================
function TextoDeIPhone(props: TextProps) {
  const { fontScale } = useWindowDimensions();
  const alto = StyleSheet.flatten(props.style)?.lineHeight;
  if (typeof alto !== 'number' || props.allowFontScaling === false) return <TextoDelTelefono {...props} />;
  const lineHeight = renglonEntero(alto, escalaDelTexto(fontScale, props.maxFontSizeMultiplier));
  return <TextoDelTelefono {...props} style={[props.style, { lineHeight }]} />;
}

export const Text = Platform.OS === 'ios' ? TextoDeIPhone : TextoDelTelefono;
