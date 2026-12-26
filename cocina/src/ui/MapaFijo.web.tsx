import { Text, View } from 'react-native';

import type { Pin } from '@/api/place';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';

/**
 * The small map, set aside on a computer for `MapaPunto.web`'s reason. ⚠️ It is no button
 * here, whatever `onAjustar` is: there is no map behind it to open.
 */
export function MapaFijo({ punto, sinPunto = null }: { punto: Pin | null; sinPunto?: string | null; onAjustar?: () => void }) {
  const frase = punto === null ? sinPunto : ES.mapa.enElTelefono;
  return (
    <View
      style={{
        padding: SIZE.space * 2,
        borderRadius: ESQUINA.hoja,
        borderWidth: 1,
        borderColor: PALETTE.linea,
        backgroundColor: PALETTE.banda,
      }}
    >
      {frase !== null && (
        <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{frase}</Text>
      )}
    </View>
  );
}
