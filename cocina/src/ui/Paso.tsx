import { useEffect, type ReactNode } from 'react';
import { Pressable, Text } from 'react-native';

import { alVolver } from '@/lib/atras';
import { PALETTE, SIZE } from '@/theme/palette';

// ============================================================================
// ONE STEP OF SOMETHING LONGER — the account, a dish's options, the charge — handed to who frames it: a phone gives it
// the whole screen, its button at the foot; a wide window, the box beside the list. Cards 140 to 143 of the board.
// ⚠️ No step is a `Modal`: each one is typed in, and a phone's keyboard is the screen's to handle (`@/ui/Formulario`).
// ============================================================================

export interface UnPaso {
  readonly titulo: string;
  readonly cuerpo: ReactNode;
  readonly pie: ReactNode;
  /** Where its *Volver* and the phone's back go, or `null`: out of the screen. */
  readonly atras: (() => void) | null;
}

export type Marco = (paso: UnPaso) => ReactNode;

/** The phone's back, while there is a step to go back to. */
export function useAtras(atras: (() => void) | null): void {
  useEffect(() => {
    if (atras === null) return undefined;
    const sub = alVolver(() => {
      atras();
      return true;
    });
    return () => sub.remove();
  }, [atras]);
}

/** A quiet way to something she seldom needs. */
export function Enlace({ texto, onPress, apagado = false }: { texto: string; onPress: () => void; apagado?: boolean }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={texto}
      onPress={onPress}
      style={({ pressed }) => ({ alignSelf: 'flex-start', minHeight: SIZE.tapTarget, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: apagado ? PALETTE.tintaApagada : PALETTE.accion }}>{texto}</Text>
    </Pressable>
  );
}
