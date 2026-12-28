// ============================================================================
// THE ROW THAT CLOSES A BASKET, WITH A MOUSE — `CierreCarrito.tsx`'s row, and a button where
// the phone's slide is. A slide is the phone's guard against a thumb that brushes the screen;
// a mouse does not brush, and dragging one across a track is work.
// ⚠️ ONE PRESS, ONE COMMIT: the button is spent once pressed, until the basket it closed is
// gone, so a double click never records twice.
//
// ⚠️ IN VENDER, AND IN COMPRAR'S TABLE, THE ONE PRESS IS TWO STEPS (`cobro`, card wera-mx/pendientes#66): the first says the total and
// the second sells, on a button that does not move. It is the slide's guard, for a key: F12, then Enter.
// ============================================================================

import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { PALETTE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Texto as Text } from '@/ui/Texto';

export function CierreCarrito({
  onEmpty,
  word,
  onCommit,
  canCommit,
  blocked = null,
  cobro = null,
}: {
  onEmpty: () => void;
  word: string;
  /** The slide's own sentence: a button is its word. */
  label: string;
  onCommit: () => void;
  canCommit: boolean;
  onTap?: () => void;
  compact?: boolean;
  blocked?: ReactNode;
  cobro?: { readonly abierto: boolean; readonly onAbrir: () => void; readonly onRegresar: () => void; readonly confirmar?: string } | null;
}) {
  const { scale } = useDensity();
  const spent = useRef(false);
  useEffect(() => {
    spent.current = false;
  }, [onCommit]);
  const commit = () => {
    if (spent.current) return;
    spent.current = true;
    onCommit();
  };
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space }}>
      <Pressable
        accessibilityRole="button"
        onPress={cobro?.abierto === true ? cobro.onRegresar : onEmpty}
        style={{ minHeight: scale.tapTarget, justifyContent: 'center' }}
      >
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: cobro?.abierto === true ? PALETTE.accion : PALETTE.error }}>
          {cobro?.abierto === true ? ES.teclado.regresar : ES.counter.cart.empty}
        </Text>
      </Pressable>
      {canCommit ? (
        <View style={{ flex: 1 }}>
          {cobro === null ? (
            <BotonLleno label={word} onPress={commit} variante="principal" />
          ) : (
            <BotonLleno
              label={cobro.abierto ? (cobro.confirmar ?? ES.teclado.confirmar) : word}
              tecla={cobro.abierto ? ES.teclado.enter : ES.teclado.f12}
              onPress={cobro.abierto ? commit : cobro.onAbrir}
              variante="principal"
            />
          )}
        </View>
      ) : (
        blocked
      )}
    </View>
  );
}
