import { Pressable, Text } from 'react-native';

import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';

// ONE OF A FEW, EACH ONE TAP: the part of the menu a dish goes in (card 129), how many may be chosen (130). Its
// words get heavier too, never the colour alone. The row it stands in is the caller's `radiogroup`.
export function Ficha({
  texto,
  on,
  disabled,
  papel = 'radio',
  onPress,
}: {
  texto: string;
  on: boolean;
  disabled: boolean;
  /** One of several, or any number of them. */
  papel?: 'radio' | 'checkbox';
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={papel}
      accessibilityLabel={texto}
      accessibilityState={{ checked: on, disabled }}
      aria-checked={on}
      disabled={disabled}
      onPress={onPress}
      style={{
        minHeight: SIZE.tapTarget,
        minWidth: SIZE.tapTarget,
        // Very large letters: it breaks its words inside, never past the screen.
        maxWidth: '100%',
        alignItems: 'center',
        justifyContent: 'center',
        paddingHorizontal: SIZE.space,
        borderRadius: ESQUINA.chip,
        borderWidth: 1,
        borderColor: on ? PALETTE.accion : PALETTE.linea,
        backgroundColor: on ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: on ? '700' : '600', color: on ? PALETTE.accion : PALETTE.tinta }}>{texto}</Text>
    </Pressable>
  );
}
