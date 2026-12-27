import { useEffect, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { alVolver } from '@/lib/atras';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Text } from '@/ui/Texto';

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

/** A step in the box beside the list: its button stays in sight however long the rest is. */
export function EnCaja({ titulo, cuerpo, pie, atras }: UnPaso) {
  return (
    <View style={{ flex: 1 }}>
      <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, flexShrink: 1 }} contentContainerStyle={{ gap: SIZE.space * 1.25, paddingBottom: SIZE.space }}>
        {atras !== null && <Enlace texto={ES.vender.volver} onPress={atras} />}
        <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
          {titulo}
        </Text>
        {cuerpo}
      </ScrollView>
      {pie !== null && <View style={{ gap: SIZE.rowGap, paddingTop: SIZE.space, borderTopWidth: 1, borderTopColor: PALETTE.linea }}>{pie}</View>}
    </View>
  );
}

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
/** `ayuda`: what a screen reader says, where its words alone do not say of what. */
export function Enlace({ texto, onPress, apagado = false, ayuda }: { texto: string; onPress: () => void; apagado?: boolean; ayuda?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={ayuda ?? texto}
      onPress={onPress}
      style={({ pressed }) => ({ alignSelf: 'flex-start', maxWidth: '100%', minHeight: SIZE.tapTarget, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '700', color: apagado ? PALETTE.tintaApagada : PALETTE.accion }}>{texto}</Text>
    </Pressable>
  );
}
