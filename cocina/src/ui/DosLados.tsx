import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SIZE } from '@/theme/palette';
import { CAJA_ANCHO, EL_RESTO } from '@/theme/ventanaAncha';
import { Formulario } from '@/ui/Formulario';

// ============================================================================
// A ROOM IN A WIDE WINDOW: what she works on at the left, and at the right what must stay in
// sight while she does (how it will look, the code, the button that sends it). Cards
// wera-mx/pendientes#55 to #59, the page the owner approved on 2026-12-25. Each side scrolls by
// itself, and makes room for a tablet's keyboard. `conPie`: the right one is `@/ui/Paso`'s `EnCaja`, which scrolls by itself over a button that stays. ⚠️ On a phone nothing draws it: each screen keeps its one column.
// ============================================================================

export function DosLados({ izquierda, derecha, conPie = false }: { izquierda: ReactNode; derecha: ReactNode; conPie?: boolean }) {
  // The system's own strip at a tablet's foot; none on a computer.
  const { bottom } = useSafeAreaInsets();
  const relleno = { gap: SIZE.space * 1.25, paddingBottom: bottom + SIZE.space * 3 } as const;
  return (
    <View style={{ flex: 1, flexDirection: 'row', gap: SIZE.space * 1.5, paddingHorizontal: SIZE.space * 1.5 }}>
      <Formulario style={EL_RESTO} contentContainerStyle={relleno}>
        {izquierda}
      </Formulario>
      {conPie ? (
        <View style={{ width: CAJA_ANCHO, flexShrink: 0, gap: SIZE.space, paddingBottom: Math.max(bottom + SIZE.rowGap, SIZE.space * 1.5) }}>{derecha}</View>
      ) : (
        <Formulario style={{ width: CAJA_ANCHO, flexGrow: 0, flexShrink: 0 }} contentContainerStyle={relleno}>
          {derecha}
        </Formulario>
      )}
    </View>
  );
}
