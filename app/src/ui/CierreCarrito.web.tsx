// ============================================================================
// THE ROW THAT CLOSES A BASKET, WITH A MOUSE — `CierreCarrito.tsx`'s row, and a button where
// the phone's slide is. A slide is the phone's guard against a thumb that brushes the screen;
// a mouse does not brush, and dragging one across a track is work.
// ⚠️ ONE PRESS, ONE COMMIT: the button is spent once pressed, until the basket it closed is
// gone, so a double click never records twice.
// ============================================================================

import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, Text, View } from 'react-native';

import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { PALETTE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';

export function CierreCarrito({
  onEmpty,
  word,
  onCommit,
  canCommit,
  blocked = null,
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
        accessibilityLabel={ES.counter.cart.empty}
        onPress={onEmpty}
        style={{ minHeight: scale.tapTarget, justifyContent: 'center' }}
      >
        <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.error }}>
          {ES.counter.cart.empty}
        </Text>
      </Pressable>
      {canCommit ? (
        <View style={{ flex: 1 }}>
          <BotonLleno label={word} onPress={commit} variante="principal" />
        </View>
      ) : (
        blocked
      )}
    </View>
  );
}
