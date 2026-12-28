import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import { columnasDelPlano, cuadroDe, filasDelPlano, type Mesa, type Zona } from '@/lib/plano';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Text } from '@/ui/Texto';

// ============================================================================
// AN AREA'S TABLES, EACH ON ITS SQUARE. Card 196 of the board: she arranges them on it, and it is what
// she will read all day. The same squares on a phone and on a computer, where they only grow so far.
// ⚠️ ITS WORDS STOP GROWING WITH THE LETTERS OF THE PHONE (`LETRA_HASTA`): five squares across a phone hold no
// more. What each one says is read whole by a screen reader, and by the box a tap opens.
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

const HUECO = 6;
const CUADRO_MAXIMO = 118;
export const LETRA_HASTA = 1.25;

export function PlanoDeMesas({
  zona,
  filasDeMas = 0,
  mesa,
  vacio,
}: {
  zona: Zona;
  /** Empty rows below the last one: room to put another. */
  filasDeMas?: number;
  mesa: (m: Mesa) => ReactNode;
  /** An empty square; left out, it is only air. */
  vacio?: (x: number, y: number) => ReactNode;
}) {
  const columnas = columnasDelPlano(zona);
  const filas = filasDelPlano(zona) + filasDeMas;
  const en = new Map(zona.mesas.map((m) => [cuadroDe(m), m]));
  return (
    <View style={{ gap: HUECO, width: '100%', maxWidth: columnas * (CUADRO_MAXIMO + HUECO) }}>
      {Array.from({ length: filas }, (_, y) => (
        <View key={y} style={{ flexDirection: 'row', gap: HUECO }}>
          {Array.from({ length: columnas }, (__, x) => {
            const m = en.get(`${x},${y}`);
            return (
              <View key={x} style={{ flex: 1, aspectRatio: 1 }}>
                {m === undefined ? vacio?.(x, y) : mesa(m)}
              </View>
            );
          })}
        </View>
      ))}
    </View>
  );
}

/** One square: a table, or a place for one. */
export function Cuadro({
  dice,
  elegida = false,
  hueco = false,
  ocupada = false,
  disabled = false,
  onPress,
  children,
}: {
  /** What a screen reader says of it. */
  dice: string;
  elegida?: boolean;
  hueco?: boolean;
  /** There are people at it: ⚠️ never the colour alone, the square says since when. */
  ocupada?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={dice}
      accessibilityState={{ selected: elegida, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 2,
        borderRadius: ESQUINA.chip,
        borderWidth: elegida ? 2 : 1,
        borderStyle: hueco ? 'dashed' : 'solid',
        borderColor: elegida ? PALETTE.accion : ocupada ? PALETTE.marca : PALETTE.linea,
        opacity: disabled ? 0.45 : 1,
        backgroundColor: ocupada ? PALETTE.marcaSuave : elegida || pressed ? PALETTE.accionSuave : hueco ? 'transparent' : PALETTE.superficie,
      })}
    >
      {children}
    </Pressable>
  );
}

/** Its name, as large as the square lets it. */
export function NombreEnCuadro({ nombre }: { nombre: string }) {
  const corto = nombre.trim().length <= 3;
  // On a phone a square holds a word of seven letters: a longer one, or larger letters, give way
  // before the word is cut in two.
  const { width } = useWindowDimensions();
  const letras = width < 600 ? Math.max(...nombre.trim().split(/\s+/).map((p) => p.length)) : 0;
  const talla = letras > 7 ? Math.max(0.7, 7 / letras) : 1;
  const hasta = corto || letras === 0 ? LETRA_HASTA : Math.min(LETRA_HASTA, Math.max(1, 7 / letras));
  return (
    <Text
      numberOfLines={corto ? 1 : 2}
      maxFontSizeMultiplier={hasta}
      style={{ fontSize: corto ? SIZE.bodySize * 1.25 : SIZE.smallSize * talla, fontWeight: '700', textAlign: 'center', color: PALETTE.tinta }}
    >
      {nombre}
    </Text>
  );
}
