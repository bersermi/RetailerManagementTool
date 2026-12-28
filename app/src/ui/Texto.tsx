import { Text, useWindowDimensions, type TextProps } from 'react-native';

import { useDensity } from '@/theme/DensityProvider';
import { esLetraEnorme, letraHasta } from '@/theme/density';

// ============================================================================
// EVERY WORD OF WERA TIENDA. Its letters grow with the phone's until they are
// `LETRA_MAX` times `Normal`'s, and stop there, on every screen alike.
//
// ⚠️ WHY A LIMIT, AND WHY HERE. An iPhone's accessibility sizes draw a letter three times
// as big: headings read *Pro…*, *Ventas* and *Compras* overlapped, and *Cerrar* left the
// screen. Limiting the counters alone (cards 230 and 233) left each screen with letters
// of its own size. `@/theme/density` keeps the number, and `letraHasta` stops
// `Letra grande` at the same letter: larger than that, two words did not fit beside each other.
//
// `Text` comes from here and never from `react-native`: `test/texto.test.ts` holds it.
// A text that passes its own `maxFontSizeMultiplier` keeps it.
// ============================================================================
export function Texto({ unRenglon = false, ...props }: Props) {
  const { scale } = useDensity();
  const tope = props.maxFontSizeMultiplier ?? letraHasta(scale);
  return unRenglon ? <Corto {...props} maxFontSizeMultiplier={tope} /> : <Text {...props} maxFontSizeMultiplier={tope} />;
}

type Props = TextProps & {
  /** A name or a heading on one line, that takes a second with the largest letters before it is cut. */
  unRenglon?: boolean;
};

function Corto(props: TextProps) {
  const { scale } = useDensity();
  return <Text numberOfLines={esLetraEnorme(scale, useWindowDimensions().fontScale) ? 2 : 1} {...props} />;
}
