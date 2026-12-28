import { Children, useState, type ReactNode } from 'react';
import { View } from 'react-native';

import { SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { EL_RESTO, columnasDe } from '@/theme/ventanaAncha';

// ============================================================================
// CARDS IN COLUMNS, for a wide window (cards wera-mx/pendientes#56 to #58): as many columns as fit,
// each card under the last of its own, so a short one leaves no hole. The order they are given in
// reads across. ⚠️ One more card enters at the end and moves none (the page the owner approved).
// ============================================================================

export function Rejilla({ children, minimo = 300, maximo = 3 }: { children: ReactNode; minimo?: number; maximo?: number }) {
  const [ancho, setAncho] = useState(0);
  const tarjetas = Children.toArray(children);
  const n = columnasDe(ancho, minimo, SIZE.space, maximo);
  return (
    <View onLayout={(e) => setAncho(e.nativeEvent.layout.width)} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.space }}>
      {ancho === 0
        ? null
        : Array.from({ length: n }, (_, columna) => (
            <View key={columna} style={{ ...EL_RESTO, gap: SIZE.space }}>
              {tarjetas.filter((_una, i) => i % n === columna)}
            </View>
          ))}
    </View>
  );
}

/** The same sections one under another on a phone, and as cards in columns in a wide window. */
export function EnColumnas({ children }: { children: ReactNode }) {
  return useAncha() ? <Rejilla>{children}</Rejilla> : children;
}
