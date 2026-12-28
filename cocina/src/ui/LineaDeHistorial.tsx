import { router } from 'expo-router';
import { Pressable, View } from 'react-native';

import type { Hecho } from '@/api/historial';
import { detallesDe, montoTexto, queTexto } from '@/lib/historial';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

/** One thing done, in *Quién hizo qué* and beside one of her team. An order's opens it. */
export function LineaDeHistorial({ hecho, primera, varias, deUna, sucursal = null }: { hecho: Hecho; primera: boolean; varias: boolean; deUna?: Date; sucursal?: string | null }) {
  const grande = useLetraGrande();
  const { pedido } = hecho;
  const monto = montoTexto(hecho);
  const detalles = [...detallesDe(hecho, varias, deUna), ...(sucursal === null ? [] : [sucursal])];
  const caja = {
    flexDirection: 'row',
    alignItems: 'center',
    gap: SIZE.space,
    padding: SIZE.space,
    minHeight: SIZE.tapTarget,
    borderTopWidth: primera ? 0 : 1,
    borderTopColor: PALETTE.linea,
  } as const;
  const dentro = (
    <>
      <View style={{ flex: 1, gap: SIZE.rowGap, ...(grande ? null : { flexDirection: 'row', justifyContent: 'space-between' }) }}>
        <View style={{ flex: grande ? undefined : 1, gap: 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{queTexto(hecho)}</Text>
          {detalles.map((d) => (
            <Text key={d} style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
              {d}
            </Text>
          ))}
        </View>
        {monto !== null && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>{monto}</Text>}
      </View>
      {pedido !== null && <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />}
    </>
  );
  if (pedido === null) {
    return (
      <View accessible style={caja}>
        {dentro}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={[queTexto(hecho), monto, ...detalles].filter((x) => x !== null).join('. ')}
      accessibilityHint={ES.historial.verPedido}
      onPress={() => router.push({ pathname: '/pedido', params: { id: pedido.id, dia: pedido.dia, desde: 'historial' } })}
      style={caja}
    >
      {dentro}
    </Pressable>
  );
}
