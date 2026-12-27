import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { Pressable, View } from 'react-native';

import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

// ============================================================================
// A ROW WITH A SWITCH — her settings' screens (`10.5b-iv-c`), the family-shell page's
// `.gr` with its `.switch` (*Cómo te pagan*, *Para llevar o comer aquí*). `@/ui/Fila`'s
// layout, the switch at its end; the WHOLE ROW is the target, as in the drawing.
//
// ⚠️ DRAWN, NOT ANIMATED: Reanimated is let into three modules only (`test/pestanas.test.ts`),
// and a switch that jumps is read at once. ⚠️ A ROW THAT CANNOT CHANGE IS STILL DRAWN — *Efectivo*,
// always on, and the last way a kitchen hands plates over — with `fijo`: no tap, its words say why.
// ============================================================================

export function FilaInterruptor({
  icono,
  titulo,
  detalle = null,
  encendido,
  onCambiar,
  fijo = false,
  disabled = false,
}: {
  icono: NombreIcono;
  titulo: string;
  detalle?: string | null;
  encendido: boolean;
  onCambiar?: (encendido: boolean) => void;
  /** It cannot be changed here: drawn, never tappable. */
  fijo?: boolean;
  /** A save is out: nothing changes until it answers. */
  disabled?: boolean;
}) {
  const quieto = fijo || disabled || onCambiar === undefined;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={detalle === null ? titulo : `${titulo}. ${detalle}`}
      accessibilityState={{ checked: encendido, disabled: quieto }}
      aria-checked={encendido}
      disabled={quieto}
      onPress={() => onCambiar?.(!encendido)}
      style={({ pressed }) => ({
        minHeight: SIZE.tapTarget + SIZE.rowGap,
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.space,
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.space,
        backgroundColor: pressed ? PALETTE.fondo : PALETTE.superficie,
      })}
    >
      <Icono name={icono} size={SIZE.iconSize} color={PALETTE.tintaApagada} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.tinta }}>{titulo}</Text>
        {detalle !== null && (
          <Text style={{ fontSize: SIZE.smallSize - 0.6, lineHeight: 18, color: PALETTE.tintaApagada }}>{detalle}</Text>
        )}
      </View>
      <DibujoDeInterruptor encendido={encendido} opacidad={fijo ? 0.55 : disabled ? 0.7 : 1} />
    </Pressable>
  );
}

/** The switch alone, drawn: what is tapped is whoever holds it. */
export function DibujoDeInterruptor({ encendido, opacidad = 1 }: { encendido: boolean; opacidad?: number }) {
  return (
    <View
      // ⚠️ Never flattened: on Android, going from faded to whole while saving crashed the screen (`addViewAt`, card 129).
      collapsable={false}
      style={{
        width: 46,
        height: 28,
        borderRadius: ESQUINA.boton,
        padding: 3,
        justifyContent: 'center',
        alignItems: encendido ? 'flex-end' : 'flex-start',
        backgroundColor: encendido ? PALETTE.accion : PALETTE.linea,
        opacity: opacidad,
      }}
    >
      <View style={{ width: 22, height: 22, borderRadius: ESQUINA.marca, backgroundColor: PALETTE.superficie }} />
    </View>
  );
}
