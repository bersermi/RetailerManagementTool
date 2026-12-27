import { Pressable, View } from 'react-native';

import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// ============================================================================
// A ROW THAT OPENS A WHEEL (`@/ui/HojaRueda`) — its question over it, what she chose in it. Plan task `10.9o`: one row in
// place of a block of buttons. Nothing chosen yet reads *Elige*, in grey.
// ============================================================================

export function FilaDeRueda({
  titulo,
  valor,
  nota = null,
  falta = false,
  onPress,
}: {
  titulo: string;
  valor: string;
  /** Beside what she chose, in grey: *desde el último*. */
  nota?: string | null;
  falta?: boolean;
  onPress: () => void;
}) {
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{titulo}</Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${titulo} ${valor}${nota === null ? '' : `, ${nota}`}`}
        onPress={onPress}
        style={({ pressed }) => ({
          minHeight: SIZE.tapTarget + 4,
          flexDirection: 'row',
          alignItems: 'center',
          gap: SIZE.rowGap,
          paddingHorizontal: SIZE.space,
          paddingVertical: SIZE.rowGap,
          borderRadius: ESQUINA.campo,
          borderWidth: 1,
          borderColor: PALETTE.linea,
          backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
        })}
      >
        <View style={{ flex: 1, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'baseline', columnGap: SIZE.rowGap }}>
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: falta ? '400' : '700', color: falta ? PALETTE.tintaApagada : PALETTE.tinta }}>{valor}</Text>
          {nota !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{nota}</Text>}
        </View>
        <Icono name="chevron-right" size={20} color={PALETTE.tintaApagada} />
      </Pressable>
    </View>
  );
}
