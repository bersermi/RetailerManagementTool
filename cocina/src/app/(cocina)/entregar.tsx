import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApartados, useKitchen } from '@/api/hooks';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { CajaDeEntrega } from '@/ui/CajaDeEntrega';
import { SinSenal } from '@/ui/SinSenal';

// ============================================================================
// *ENTREGAR UN APARTADO*, pushed over the tabs from *Apartados*, from each order's *Entregar* and
// from *Hoy*'s *Lo que sigue*. What it does and why is `@/ui/CajaDeEntrega`'s, drawn beside those
// two screens in a wide window; this gives it the band, the way back and the page that scrolls.
// ============================================================================

const CADA_MEDIO_MINUTO = 30_000;

export default function Entregar() {
  const insets = useSafeAreaInsets();
  const kitchen = useKitchen();
  const apartados = useApartados(kitchen?.id ?? null);
  const ahora = useAhora(CADA_MEDIO_MINUTO);
  const volver = () => (router.canGoBack() ? router.back() : router.replace('/apartados'));
  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda titulo={ES.entregar.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: ES.entregar.volver, onPress: volver }} />
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 3 + insets.bottom, gap: SIZE.space * 1.25 }}>
        {apartados.data === undefined ? null : (
          <SinSenal sinSenal={apartados.sinSenal} leidoEn={apartados.leidoEn} porEnviar={apartados.porEnviar} ahora={ahora} cola={false} />
        )}
        <CajaDeEntrega onTerminar={volver} />
      </ScrollView>
    </View>
  );
}
