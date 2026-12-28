import { Pressable, View } from 'react-native';

import { formatMXN } from '@/format/mxn';
import { horaTexto, nombreTexto, prontoTexto, queTexto, type Orden } from '@/lib/apartados';
import { ES } from '@/strings';
import { FAMILIA_NUMERO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

// ============================================================================
// AN ORDER STILL TO HAND OVER, ON ONE LINE — a wide window's lists (card wera-mx/pendientes#54, the
// page the owner approved on 2026-12-25): beside *Hoy* the hour leads, because the list says what
// comes next; in *Apartados* the code does, because that is what she looks for.
// ⚠️ IT OPENS THE ORDER, NEVER HANDS IT OVER: the code typed is the check, from every door.
// ============================================================================

export function RenglonOrden({
  orden,
  ahora,
  primero,
  elegida = false,
  onAbrir,
}: {
  orden: Orden;
  ahora: Date;
  primero: 'hora' | 'codigo';
  elegida?: boolean;
  onAbrir: () => void;
}) {
  const pronto = prontoTexto(orden, ahora);
  const hora = (
    <View key="hora" style={{ alignItems: primero === 'hora' ? 'flex-start' : 'flex-end' }}>
      <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', fontVariant: ['tabular-nums'], color: pronto === null ? PALETTE.tintaApagada : PALETTE.marca }}>
        {horaTexto(orden.hora, ahora)}
      </Text>
      {pronto !== null && <Text style={{ fontSize: 12, fontWeight: '700', color: PALETTE.marca }}>{pronto}</Text>}
    </View>
  );
  const codigo = (
    <Text key="codigo" style={{ fontFamily: FAMILIA_NUMERO, fontSize: 22, fontVariant: ['tabular-nums'], color: PALETTE.tinta }}>
      {orden.codigo}
    </Text>
  );
  const quien = orden.vecino === null ? null : nombreTexto(orden.vecino);
  const como = ES.loQueSigue.comer[orden.comer];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={ES.apartados.abrirAyuda(orden.codigo)}
      accessibilityState={{ selected: elegida }}
      onPress={onAbrir}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.space,
        minHeight: SIZE.tapTarget,
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.rowGap,
        borderRadius: ESQUINA.hoja,
        backgroundColor: elegida ? PALETTE.accionSuave : pressed ? PALETTE.fondo : PALETTE.superficie,
      })}
    >
      {primero === 'hora' ? hora : codigo}
      <View style={{ flex: 1, gap: 1 }}>
        <Text numberOfLines={1} style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: PALETTE.tinta }}>
          {queTexto(orden)}
        </Text>
        <Text numberOfLines={1} style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada }}>
          {quien === null ? como : `${quien} · ${como}`}
        </Text>
        <Text style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada }}>
          {`${formatMXN(orden.cobroCentavos)} ${ES.loQueSigue.pago[orden.pago]}`}
        </Text>
      </View>
      {primero === 'hora' ? codigo : hora}
    </Pressable>
  );
}
