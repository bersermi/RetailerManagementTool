import { Text, View } from 'react-native';

import type { AddressForm, Pin } from '@/api/place';
import type { Destino } from '@/lib/google';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';

// ============================================================================
// THE MAP, SET ASIDE ON A COMPUTER. `react-native-maps` draws on no browser, and its
// import alone kept *Mi cocina* from opening (measured 2026-12-24). A browser's own map
// needs a key of its own, so until then this says where the pin is moved. The pin she
// has stays as it is: nothing here calls `onPin`.
// ============================================================================
export function MapaPunto(_: {
  pin: Pin | null;
  direccion: AddressForm | null;
  abreEn?: Destino | null;
  onPin: (pin: Pin | null) => void;
  onBuscando?: (buscando: boolean) => void;
}) {
  return (
    <View
      style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: SIZE.space * 2, backgroundColor: PALETTE.banda }}
    >
      <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{ES.mapa.enElTelefono}</Text>
    </View>
  );
}
