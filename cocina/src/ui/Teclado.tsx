import { Icono } from '@/ui/Icono';
import { Pressable, View } from 'react-native';

import { DIGITOS } from '@/lib/apartados';
import { useTeclas } from '@/lib/teclas';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE CODE, TYPED — *Entregar un apartado*'s three boxes and its keypad. Plan task
// `10.5b-iv-a`, slice 3's handover as the family-shell page draws it (`codeSheet`): three
// boxes that fill as she taps, red when the code is not one of today's, and a keypad of
// its own — big keys at the counter, no system keyboard over the screen, nothing to
// focus. What a key does is `@/lib/apartados`' `teclear`. ⚠️ Its digits grow only as far as their box:
// at the largest letters they were cut in half.
// ============================================================================

const TECLAS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'borrar'] as const;

/** `enTurno`: the box the next digit goes to is outlined — no keypad under it says so. `n`: six for a customer's number. */
export function Casillas({ codigo, mal, enTurno = false, n = DIGITOS }: { codigo: string; mal: boolean; enTurno?: boolean; n?: number }) {
  const largo = DIGITOS < n;
  return (
    <View accessible accessibilityLabel={codigo.split('').join(' ')} style={{ flexDirection: 'row', justifyContent: 'center', gap: largo ? SIZE.rowGap - 2 : SIZE.space }}>
      {Array.from({ length: n }, (_, i) => {
        const digito = codigo[i] ?? '';
        return (
          <View
            key={i}
            style={{
              width: largo ? 42 : 58,
              height: largo ? 52 : 66,
              marginRight: largo && i === n / 2 - 1 ? SIZE.rowGap : 0,
              borderRadius: ESQUINA.campo,
              borderWidth: 2,
              alignItems: 'center',
              justifyContent: 'center',
              borderColor: mal ? PALETTE.error : digito !== '' || (enTurno && i === codigo.length) ? PALETTE.accion : PALETTE.linea,
              backgroundColor: PALETTE.superficie,
            }}
          >
            <Text maxFontSizeMultiplier={1.4} style={{ ...TITULO, fontSize: largo ? 26 : 34, color: mal ? PALETTE.error : PALETTE.tinta }}>{digito}</Text>
          </View>
        );
      })}
    </View>
  );
}

/** `ancho`: a key's, less in the box beside the list. */
export function Teclado({ onTecla, ancho = 92 }: { onTecla: (tecla: string) => void; ancho?: number }) {
  // A computer's own keyboard, or a scanner that types.
  useTeclas((key) => {
    if (!/^\d$/.test(key) && key !== 'Backspace') return false;
    onTecla(key === 'Backspace' ? 'borrar' : key);
    return true;
  });
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: SIZE.rowGap, maxWidth: 3 * ancho + 2 * SIZE.rowGap, alignSelf: 'center' }}>
      {TECLAS.map((tecla, i) =>
        tecla === '' ? (
          <View key={`hueco-${i}`} style={{ width: ancho, height: 56 }} />
        ) : (
          <Pressable
            key={tecla}
            accessibilityRole="button"
            accessibilityLabel={tecla === 'borrar' ? ES.entregar.borrar : tecla}
            onPress={() => onTecla(tecla)}
            style={({ pressed }) => ({
              width: ancho,
              height: 56,
              borderRadius: ESQUINA.boton,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
              borderWidth: 1,
              borderColor: PALETTE.linea,
            })}
          >
            {tecla === 'borrar' ? (
              <Icono name="backspace-outline" size={26} color={PALETTE.tinta} />
            ) : (
              <Text maxFontSizeMultiplier={1.5} style={{ fontSize: 26, fontWeight: '600', color: PALETTE.tinta }}>{tecla}</Text>
            )}
          </Pressable>
        ),
      )}
    </View>
  );
}
