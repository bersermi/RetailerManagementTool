import { Platform, StyleSheet, Text as TextoDelTelefono, useWindowDimensions, type TextProps } from 'react-native';

import { escalaDelTexto, renglonEntero } from '@/theme/renglon';

// ============================================================================
// WERA COCINA’S `Texto` (card 198, 2026-12-27), code for code (`test/gemelos.test.ts`):
// what the files both apps share draw with. This app’s other screens still take
// theirs from `react-native`.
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
