import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useKitchen, usePlatillosComoLosVen } from '@/api/hooks';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { BarraVista } from '@/ui/BarraVista';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';
import { MenuCompleto } from '@/vecinos/ui/MenuCompleto';

// ============================================================================
// HER WHOLE MENU, AS A NEIGHBOUR SEES IT. Card 132 of the board: *Ver todo el menú* in *Ver como la ven*, under the
// same dark bar, whose *Cerrar* goes back to her page. Itacate's part (`@/vecinos/ui/MenuCompleto`), to read.
// ============================================================================

export default function MenuComoLoVen() {
  const kitchen = useKitchen();
  const menu = usePlatillosComoLosVen(kitchen?.id ?? null);

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <BarraVista texto={ES.vista.menu} onCerrar={() => (router.canGoBack() ? router.back() : router.replace('/como-la-ven'))} />
      {kitchen !== null && menu.data !== undefined ? (
        <MenuCompleto cocinaId={kitchen.id} menu={menu.data} />
      ) : (
        <View style={{ padding: SIZE.space * 2, gap: SIZE.space }}>
          {menu.isError ? (
            <>
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.cocina.sinLeer}</Text>
              <BotonLleno label={ES.cocina.otraVez} onPress={() => void menu.refetch()} />
            </>
          ) : (
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.rowGap }}>
              <ActivityIndicator color={PALETTE.accion} />
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{ES.cocina.leyendo}</Text>
            </View>
          )}
        </View>
      )}
    </View>
  );
}
