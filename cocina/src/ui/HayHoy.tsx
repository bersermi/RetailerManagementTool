import { Pressable } from 'react-native';

import { ES } from '@/strings';
import { SIZE } from '@/theme/palette';
import { DibujoDeInterruptor } from '@/ui/FilaInterruptor';

// ONE TAP: is there any today? Card 131 of the board. A switch at the end of a dish, a size or an option. ⚠️ `fijo`
// is a dish out because of something else (no size or no option left): it is drawn off, and its row says why.
export function HayHoy({ nombre, hay, fijo = false, onCambiar }: { nombre: string; hay: boolean; fijo?: boolean; onCambiar: (hay: boolean) => void }) {
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={ES.platillos.hayHoy(nombre)}
      accessibilityState={{ checked: hay, disabled: fijo }}
      // ⚠️ A browser is told nothing by `accessibilityState` (react-native-web leaves it out).
      aria-checked={hay}
      disabled={fijo}
      onPress={() => onCambiar(!hay)}
      style={{ minWidth: SIZE.tapTarget + SIZE.space * 1.5, minHeight: SIZE.tapTarget, alignItems: 'flex-end', justifyContent: 'center', paddingRight: SIZE.space }}
    >
      <DibujoDeInterruptor encendido={hay} opacidad={fijo ? 0.45 : 1} />
    </Pressable>
  );
}
