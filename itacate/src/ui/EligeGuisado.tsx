import { Pressable, Text, useWindowDimensions, View } from 'react-native';

import type { SeElige } from '@/api/guisados';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';

// ============================================================================
// WHICH GUISADO — on the sheet where she reserves. Card 133 of the board: the kitchen's question in its own word,
// each with how many are left; one that ran out stays, greyed and saying so, so she sees why it is not hers to take.
// ⚠️ NEVER COLOUR ALONE: the chosen one has a filled radio and heavier words. Which one counts is `@/lib/apartar`'s.
// ============================================================================

export function EligeGuisado({ elige, elegido, onElegir }: { elige: SeElige; elegido: string | null; onElegir: (id: string) => void }) {
  // Very large letters: how many are left goes under the name, which would break in the middle beside it.
  const grande = useWindowDimensions().fontScale >= 1.4;
  const ninguno = elige.guisados.every((g) => g.quedan === 0);
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tinta }}>{elige.pregunta}</Text>
      {ninguno ? (
        <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{ES.guisado.enLaCocina}</Text>
      ) : (
        <View accessibilityRole="radiogroup" accessibilityLabel={elige.pregunta} style={{ gap: SIZE.rowGap / 2 }}>
          {elige.guisados.map((g) => {
            const on = g.id === elegido;
            const hay = g.quedan > 0;
            const quedan = hay ? ES.guisado.quedan(g.quedan) : ES.guisado.yaNoHay;
            return (
              <Pressable
                key={g.id}
                accessibilityRole="radio"
                accessibilityLabel={`${g.nombre}. ${quedan}`}
                accessibilityState={{ checked: on, disabled: !hay }}
                aria-checked={on}
                disabled={!hay}
                onPress={() => !on && onElegir(g.id)}
                style={({ pressed }) => ({
                  minHeight: SIZE.tapTarget,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: SIZE.space,
                  paddingHorizontal: SIZE.space,
                  paddingVertical: SIZE.rowGap / 2,
                  borderRadius: ESQUINA.boton,
                  borderWidth: on ? 2 : 1.5,
                  borderColor: on ? PALETTE.accion : PALETTE.linea,
                  backgroundColor: on ? PALETTE.accionSuave : PALETTE.superficie,
                  opacity: !hay ? 0.55 : pressed ? 0.7 : 1,
                })}
              >
                <View
                  style={{
                    width: 20,
                    height: 20,
                    borderRadius: 10,
                    borderWidth: on ? 6 : 2,
                    borderColor: on ? PALETTE.accion : PALETTE.linea,
                    backgroundColor: PALETTE.superficie,
                  }}
                />
                <View style={{ flex: 1, flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'stretch' : 'center', columnGap: SIZE.space }}>
                  <Text style={{ flex: grande ? undefined : 1, fontSize: SIZE.bodySize - 1, fontWeight: on ? '700' : '600', color: PALETTE.tinta }}>{g.nombre}</Text>
                  <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{quedan}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
