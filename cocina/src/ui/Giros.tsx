// ============================================================================
// WHAT HER KITCHEN IS — one choice from the kitchens' own trades. Plan task
// `10.4b-iii-b`.
//
// ⚠️ ONE, NOT SEVERAL: a kitchen's trade is her main giro and only that
// (`workspace.giro_principal`, `0072`) — Wera's shop picks several because they
// bring products; a kitchen's trade brings none. ⚠️ NOTHING IS CHOSEN FOR HER:
// a choice she never made is one she will not re-read (the owner's rule, `8g`:
// a proposal must not look decided). The list is the database's, in its order
// (`kitchen_giros()`); a row the list no longer has is simply not drawn.
// Drawn by the sign-up form and by *Giro y dirección*.
// ============================================================================

import { Icono } from '@/ui/Icono';
import { Pressable, View } from 'react-native';

import type { Giro } from '@/api/kitchen';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

export function Giros({
  giros,
  chosen,
  onChoose,
  disabled = false,
  pares = false,
}: {
  giros: readonly Giro[];
  chosen: string | null;
  onChoose: (code: string) => void;
  disabled?: boolean;
  /** Two to a row, for a wide window. */
  pares?: boolean;
}) {
  return (
    <View accessibilityRole="radiogroup" style={{ gap: SIZE.rowGap, ...(pares ? { flexDirection: 'row', flexWrap: 'wrap' } : null) }}>
      {giros.map((giro) => {
        const on = giro.code === chosen;
        return (
          <Pressable
            key={giro.code}
            accessibilityRole="radio"
            accessibilityLabel={giro.label}
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChoose(giro.code)}
            style={{
              ...(pares ? { flexGrow: 1, flexBasis: '45%' } : null),
              minHeight: SIZE.tapTarget,
              flexDirection: 'row',
              alignItems: 'center',
              gap: SIZE.space,
              paddingHorizontal: SIZE.space,
              borderRadius: ESQUINA.boton,
              borderWidth: on ? 2 : 1,
              borderColor: on ? PALETTE.accion : PALETTE.linea,
              backgroundColor: on ? PALETTE.accionSuave : PALETTE.superficie,
            }}
          >
            <Icono
              name={on ? 'radiobox-marked' : 'radiobox-blank'}
              size={SIZE.iconSize}
              color={on ? PALETTE.accion : PALETTE.tintaApagada}
            />
            <Text style={{ flexShrink: 1, fontSize: SIZE.bodySize, fontWeight: on ? '700' : '400', color: PALETTE.tinta }}>
              {giro.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
