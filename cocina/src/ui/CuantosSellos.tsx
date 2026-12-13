import { Pressable, Text, View } from 'react-native';

import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Icono } from '@/ui/Icono';

// ============================================================================
// *¿CUÁNTOS SELLOS LE DAS?* — − 1 +, at the counter. Plan task `10.9o`, the owner's ruling of 2026-12-12 (a bar gives one
// for each drink). Drawn only where a card takes several a day: with one a day the screen asks nothing, as before.
// ============================================================================

export function CuantosSellos({
  n,
  max,
  nota,
  disabled,
  onCambio,
}: {
  n: number;
  max: number;
  nota: string | null;
  disabled: boolean;
  onCambio: (n: number) => void;
}) {
  const C = ES.escanearCliente.cuantos;
  const signo = (paso: 1 | -1) => {
    const puede = !disabled && (paso < 0 ? n > 1 : n < max);
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={paso < 0 ? C.menos : C.mas}
        accessibilityState={{ disabled: !puede }}
        disabled={!puede}
        onPress={() => onCambio(n + paso)}
        style={({ pressed }) => ({
          width: SIZE.tapTarget + 8,
          height: SIZE.tapTarget + 8,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: ESQUINA.boton,
          borderWidth: 1,
          borderColor: puede ? PALETTE.accion : PALETTE.linea,
          backgroundColor: puede && !pressed ? PALETTE.accionSuave : PALETTE.superficie,
        })}
      >
        <Icono name={paso < 0 ? 'minus' : 'plus'} size={SIZE.iconSize} color={puede ? PALETTE.accion : PALETTE.tintaApagada} />
      </Pressable>
    );
  };
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize + 1, fontWeight: '600', color: PALETTE.tintaApagada }}>{C.pregunta}</Text>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
        {signo(-1)}
        <Text
          accessibilityLiveRegion="polite"
          style={{ flex: 1, textAlign: 'center', fontSize: SIZE.titleSize + 6, fontWeight: '800', fontVariant: ['tabular-nums'], color: PALETTE.tinta }}
        >
          {n}
        </Text>
        {signo(1)}
      </View>
      {nota !== null && <Text style={{ fontSize: SIZE.smallSize + 1, textAlign: 'center', color: PALETTE.tintaApagada }}>{nota}</Text>}
    </View>
  );
}
