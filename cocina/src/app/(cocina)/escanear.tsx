import { router } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKitchen } from '@/api/hooks';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { ClienteDeTarjeta } from '@/ui/ClienteDeTarjeta';
import { Formulario } from '@/ui/Formulario';

// ============================================================================
// *ESCANEAR A TU CLIENTE* — its screen, from *Sellar*. What it reads, says and gives is
// `@/ui/ClienteDeTarjeta`, drawn beside the card too in a wide window (card wera-mx/pendientes#55).
// ============================================================================

export default function Escanear() {
  const insets = useSafeAreaInsets();
  const kitchen = useKitchen();
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/sellar'));
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={ES.escanearCliente.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.escanearCliente.volver, onPress: volver }} />
      <Formulario
        bajoLaCaja={SIZE.tapTarget + SIZE.space * 2}
        contentContainerStyle={{ paddingHorizontal: SIZE.space * 2, paddingTop: SIZE.space * 1.5, paddingBottom: SIZE.space * 2 + insets.bottom, gap: SIZE.space }}
      >
        <ClienteDeTarjeta onListo={volver} />
      </Formulario>
    </View>
  );
}
