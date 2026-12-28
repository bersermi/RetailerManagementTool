import { View } from 'react-native';

import type { EstadoMostrador } from '@/api/computadoras';
import { useKitchen } from '@/api/hooks';
import { useTurno } from '@/lib/turno';
import { clockOf } from '@/lib/ventana';
import { DEL_LOCAL } from '@/lib/delLocal';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { QuienEsta } from '@/ui/QuienEres';
import { Text } from '@/ui/Texto';

/** At the foot of the menu on the kitchen's own device: who is inside; or, with nobody's PIN asked, whose name it hands over under. */
export function PieDelMostrador({ estado }: { estado: EstadoMostrador | null }) {
  const turno = useTurno(useKitchen()?.id ?? null);
  const chico = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
  if (turno !== null) return <QuienEsta />;
  return (
    <View style={{ paddingHorizontal: SIZE.space, paddingVertical: SIZE.rowGap, gap: SIZE.rowGap / 4 }}>
      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{DEL_LOCAL.nombre}</Text>
      {estado?.estado === 'abierta' ? <Text style={chico}>{ES.mostrador.abrio(estado.quien, clockOf(new Date(estado.desde)))}</Text> : null}
      <Text style={chico}>{ES.mostrador.aNombre}</Text>
    </View>
  );
}
