import { View } from 'react-native';

import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE PROPOSAL OVER AN EMPTY FORM (card wera-mx/pendientes#79): what it would be in one sentence, and one tap that
// fills the form with it. The form under it stays empty until then — `@/lib/propuestas` says what it holds.
// ============================================================================

export function Propuesta({ texto, onUsar }: { texto: string; onUsar: () => void }) {
  return (
    <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, borderWidth: 1, borderColor: PALETTE.accion, backgroundColor: PALETTE.accionSuave }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.propuesta.titulo}</Text>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '600', color: PALETTE.tinta }}>{texto}</Text>
      <BotonLleno label={ES.propuesta.usar} onPress={onUsar} />
      <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{ES.propuesta.nota}</Text>
    </View>
  );
}
