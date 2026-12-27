import { router, useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApartados, useKitchen } from '@/api/hooks';
import { ordenesDe } from '@/lib/apartados';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ApartadoDetalle } from '@/ui/ApartadoDetalle';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';

// ============================================================================
// AN ORDER, OPENED FROM THE LIST ON HER PHONE. What it says and does is `@/ui/ApartadoDetalle`'s,
// drawn beside the list in a wide window; this finds the order and gives it the band and the way back.
// ============================================================================

const CADA_MEDIO_MINUTO = 30_000;

export default function ApartadoAbierto() {
  const insets = useSafeAreaInsets();
  // `desde`: *Pedidos* opened it (card 138), and goes back there.
  const { id, desde } = useLocalSearchParams<{ id: string; desde?: string }>();
  const kitchen = useKitchen();
  const apartados = useApartados(kitchen?.id ?? null);
  const ahora = useAhora(CADA_MEDIO_MINUTO);

  const volver = () => (router.canGoBack() ? router.back() : router.replace('/apartados'));
  const quiet = { fontSize: SIZE.bodySize, color: PALETTE.tintaApagada } as const;
  const banda = <Banda titulo={ES.apartados.titulo} antetitulo={kitchen?.displayName ?? null} volver={{ label: desde === 'pedidos' ? ES.pedidos.titulo : ES.apartado.volver, onPress: volver }} />;

  if (kitchen === null || apartados.data === undefined) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {apartados.sinSenal ? (
            <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.cola.sinDatos}</Text>
          ) : apartados.isError ? (
            <>
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.apartados.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} busy={apartados.isFetching} onPress={() => void apartados.refetch()} />
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
              <ActivityIndicator color={PALETTE.accion} />
              <Text style={quiet}>{ES.apartados.leyendo}</Text>
            </View>
          )}
        </View>
      </View>
    );
  }

  const orden = ordenesDe(apartados.data.reservas, apartados.data.vecinos, ahora).find((o) => o.id === id) ?? null;
  if (orden === null) {
    return (
      <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
        {banda}
        <View style={{ padding: SIZE.space * 2 }}>
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.apartado.yaNoEsta}</Text>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      {banda}
      <ScrollView contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 3 + insets.bottom, gap: SIZE.space }}>
        <ApartadoDetalle orden={orden} kitchen={kitchen} ahora={ahora} onIrse={volver} />
      </ScrollView>
    </View>
  );
}
