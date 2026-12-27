import { View } from 'react-native';

import { useSucursales } from '@/api/hooks';
import { nombreDeSucursal } from '@/lib/sucursal';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Ficha } from '@/ui/Ficha';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHOSE NUMBERS SHE READS: every place's, or one's. Card 228 of the board. ⚠️ WITH ONE PLACE IT IS NEVER DRAWN.
// One that closed is here too: what it sold is still hers.
// ============================================================================

export function DeCualSucursal({ kitchenId, de, onElegir }: { kitchenId: string | null; de: string | null; onElegir: (lugar: string | null) => void }) {
  const lugares = useSucursales(kitchenId).data?.lugares ?? [];
  if (lugares.length < 2) return null;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{ES.sucursales.deCual}</Text>
      <View accessibilityRole="radiogroup" accessibilityLabel={ES.sucursales.deCual} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
        <Ficha texto={ES.sucursales.todas} on={de === null} disabled={false} onPress={() => onElegir(null)} />
        {lugares.map((s) => (
          <Ficha key={s.id} texto={s.nombre} on={s.id === de} disabled={false} onPress={() => onElegir(s.id)} />
        ))}
      </View>
    </View>
  );
}

/** What each is called, or `null` for every one of them while there is only one. */
export function useNombreDeSucursal(kitchenId: string | null): (lugar: string | null) => string | null {
  const { data } = useSucursales(kitchenId);
  return (lugar) => nombreDeSucursal(data, lugar);
}
