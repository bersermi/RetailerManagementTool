import type { ColorValue } from 'react-native';

import { ANCHO_DE_CIFRA, hastaDondeCabe } from '@/theme/cabe';
import { letraNumero } from '@/theme/letra';
import { SIZE } from '@/theme/palette';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { Text } from '@/ui/Texto';

/** The screen's one big number. ⚠️ Never cut in two at large letters: «$4,128» with «.34» under it is another figure. */
export function Cifra({ texto, color }: { texto: string; color: ColorValue }) {
  return (
    <Text maxFontSizeMultiplier={hastaDondeCabe(texto, SIZE.numeroSize, ANCHO_DE_CIFRA, TITULO_HASTA)} style={{ ...letraNumero(SIZE), color }}>
      {texto}
    </Text>
  );
}
