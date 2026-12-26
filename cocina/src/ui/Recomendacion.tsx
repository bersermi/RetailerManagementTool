import { Text, View } from 'react-native';

import { cifra } from '@/lib/numeros';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';

// ============================================================================
// *TE RECOMENDAMOS HOY* ON *HOY* (card wera-mx/pendientes#78): her count and one button. When it shows is
// `@/lib/recomendacion`'s.
// ============================================================================

export function Recomendacion({ vecinos, onPublicar }: { vecinos: number; onPublicar: () => void }) {
  return (
    <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.tintaApagada }}>{ES.recomendacion.titulo}</Text>
      <Text style={{ fontSize: SIZE.bodySize + 1, lineHeight: 23, fontWeight: '700', color: PALETTE.tinta }}>{ES.recomendacion.aUnSello(cifra(vecinos))}</Text>
      <BotonLleno label={ES.recomendacion.publica} onPress={onPublicar} />
    </View>
  );
}
