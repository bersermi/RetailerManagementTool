import { Pressable, View } from 'react-native';

import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Icono } from '@/ui/Icono';
import { Text } from '@/ui/Texto';

// HOW MANY, WITH ONE BUTTON AT EACH SIDE: her tables, and how many sit at one (card 196). No keyboard opens.
export function Cuantos({
  label,
  valor,
  desde = 1,
  hasta,
  disabled = false,
  onCambiar,
}: {
  label: string;
  valor: number;
  desde?: number;
  hasta: number;
  disabled?: boolean;
  onCambiar: (n: number) => void;
}) {
  const boton = (icono: 'minus' | 'plus', dice: string, n: number) => {
    const quieto = disabled || n < desde || hasta < n;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={dice}
        accessibilityState={{ disabled: quieto }}
        disabled={quieto}
        onPress={() => onCambiar(n)}
        style={({ pressed }) => ({
          width: SIZE.tapTarget + SIZE.rowGap,
          height: SIZE.tapTarget + SIZE.rowGap,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: ESQUINA.chip,
          borderWidth: 1,
          borderColor: PALETTE.linea,
          backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
          opacity: quieto ? 0.4 : 1,
        })}
      >
        <Icono name={icono} size={SIZE.iconSize} color={PALETTE.accion} />
      </Pressable>
    );
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space }}>
      {boton('minus', ES.plano.menos(label), valor - 1)}
      <Text accessibilityLiveRegion="polite" style={{ minWidth: SIZE.tapTarget, textAlign: 'center', fontSize: SIZE.bodySize * 1.5, fontWeight: '700', color: PALETTE.tinta }}>
        {valor}
      </Text>
      {boton('plus', ES.plano.mas(label), valor + 1)}
    </View>
  );
}
