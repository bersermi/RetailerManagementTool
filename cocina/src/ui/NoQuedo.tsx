import { View } from 'react-native';

import type { Insumos } from '@/api/insumos';
import type { Pedido } from '@/api/pedidos';
import { useAuth } from '@/auth/AuthProvider';
import { marcarVistos, useCola } from '@/lib/cola';
import { lineasDeNoQuedo, loQueNoQuedo } from '@/lib/noQuedo';
import { useTurno } from '@/lib/turno';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

const A_LA_VISTA = 5;

/** Card 226: on *Hoy*, what this phone did with no signal and was not kept. ⚠️ It stays until she says she has read it. */
export function NoQuedo({ kitchenId, pedidos, insumos, ahora }: { kitchenId: string; pedidos: readonly Pedido[] | undefined; insumos: Insumos | undefined; ahora: Date }) {
  const userId = useAuth().session?.user.id ?? null;
  const lista = loQueNoQuedo(useCola(), userId, kitchenId, pedidos, ahora);
  // ⚠️ On the kitchen's own device it may have been another's, and who may read what it came to is not known here.
  const veCompras = useTurno(kitchenId) === null;
  if (lista.length === 0) return null;
  const lineas = lineasDeNoQuedo(lista, insumos, veCompras);
  const mas = lineas.length - A_LA_VISTA >= 1 ? ES.noQuedo.mas(lineas.length - A_LA_VISTA) : null;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.errorSuave }}>
      <Text accessibilityRole="header" style={{ ...texto, fontWeight: '600' }}>{ES.noQuedo.titulo}</Text>
      {lineas.slice(0, A_LA_VISTA).map((linea) => (
        <Text key={linea} style={texto}>{linea}</Text>
      ))}
      {mas !== null && <Text style={texto}>{mas}</Text>}
      <Text style={texto}>{ES.noQuedo.texto}</Text>
      <Enlace texto={ES.noQuedo.ya} onPress={() => marcarVistos(lista)} />
    </View>
  );
}
