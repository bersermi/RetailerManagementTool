import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKitchen } from '@/api/hooks';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { AsiFunciona } from '@/ui/AsiFunciona';
import { Banda } from '@/ui/Banda';
import { useComoSeUsa } from '@/ui/ComoSeUsa';
import { Formulario } from '@/ui/Formulario';
import { volverAMiCocina } from '@/ui/PantallaDeAjustes';
import { Rejilla } from '@/ui/Rejilla';
import { useAncha } from '@/theme/useAncha';

// ============================================================================
// *CÓMO SE USA*: the three pictures of each thing she uses, to read again (`@/lib/comoSeUsa`). Its one door is under *Ayuda* in
// *Mi cocina*, a helper's too. Beside each other in a wide window.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11): the phone is its instrument.
// ============================================================================

export default function ComoSeUsa() {
  const insets = useSafeAreaInsets();
  const kitchen = useKitchen();
  const ancha = useAncha();
  const tiras = useComoSeUsa(kitchen?.id ?? null).map(({ servicio, titulo }) => <AsiFunciona key={servicio} servicio={servicio} titulo={titulo} onCerrar={null} />);
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={ES.miCocina.comoSeUsa} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.ajustes.volver, onPress: volverAMiCocina }} />
      <Formulario contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 3 + insets.bottom, gap: SIZE.space * 1.5 }}>
        {ancha ? <Rejilla>{tiras}</Rejilla> : tiras}
      </Formulario>
    </View>
  );
}
