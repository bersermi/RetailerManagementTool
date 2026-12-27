// ============================================================================
// THE FRAME OF A WIDE WINDOW: the menu at the left and the screen in a column beside it, on a computer
// (`Marco.web`) and on an Android tablet lying down (`Marco`). The rule is `@/theme/ventanaAncha`'s and
// the rows are `@/navigation/menu`'s; this draws them.
//
// ⚠️ THE SCREEN KEEPS ITS PLACE IN THE TREE whether the menu is drawn or not, so making the window
// narrower, or turning the tablet, never unmounts what she was typing.
// ============================================================================

import { router, usePathname, useSegments } from 'expo-router';
import type { ReactNode } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useApartados, useKitchen, useLleva, useMembership, usePlatillos, usePoderes, useServicios } from '@/api/hooks';
import type { Kitchen } from '@/api/kitchen';
import { NADA_LLEVA } from '@/api/poderes';
import { useAuth } from '@/auth/AuthProvider';
import { groupOf } from '@/auth/guard';
import { ordenesDe, porCalificar } from '@/lib/apartados';
import { usaPlatillos } from '@/lib/platillos';
import { useAhora } from '@/lib/useAhora';
import { AL_PIE, esPestana, estaEn, menuDe, sinMenu, type FilaDeMenu } from '@/navigation/menu';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { MENU_ANCHO, columnaDe } from '@/theme/ventanaAncha';
import { Icono } from '@/ui/Icono';
import { Trazo } from '@/ui/Mostrador';
import { Cuenta } from '@/ui/Segmento';
import { Text } from '@/ui/Texto';

const VACA = require('@/marca/vaca-crema.png') as number;

export function MarcoAncho({
  children,
  alPie = null,
  enVezDeMiCocina = null,
}: {
  children: ReactNode;
  alPie?: ReactNode;
  enVezDeMiCocina?: ReactNode;
}) {
  const { session } = useAuth();
  const membership = useMembership();
  const group = groupOf(useSegments());
  const ruta = usePathname();
  const kitchen = useKitchen();
  const adentro = useAncha() && session !== null && membership === 'member' && group === 'cocina';
  return (
    <View style={{ flex: 1, flexDirection: 'row', backgroundColor: PALETTE.fondo }}>
      {adentro && kitchen !== null && !sinMenu(ruta) ? <Menu kitchen={kitchen} ruta={ruta} alPie={alPie} enVezDeMiCocina={enVezDeMiCocina} /> : null}
      <View style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ flex: 1, width: '100%', maxWidth: columnaDe(ruta) }}>{children}</View>
      </View>
    </View>
  );
}

/**
 * `alPie`: what else stands at the foot, above *Mi cocina* — on a computer, installing it.
 * `enVezDeMiCocina`: what stands in that row's place — on the counter's computer (`0139`), whose it is.
 */
function Menu({ kitchen, ruta, alPie, enVezDeMiCocina }: { kitchen: Kitchen; ruta: string; alPie: ReactNode; enVezDeMiCocina: ReactNode }) {
  const insets = useSafeAreaInsets();
  const lleva = useLleva(kitchen.id) ?? NADA_LLEVA;
  const poderes = usePoderes(kitchen.id);
  const servicios = useServicios(kitchen.id).data;
  const conPlatillos = usaPlatillos(usePlatillos(kitchen.id).data);
  // ⚠️ THE TAB'S OWN COUNT, from the query the tabs' layout keeps on time: nothing more is asked.
  const apartados = useApartados(kitchen.id).data;
  const ahora = useAhora(60_000);
  const espera = apartados === undefined ? 0 : porCalificar(ordenesDe(apartados.reservas, apartados.vecinos, ahora), ahora);
  return (
    <View
      accessibilityRole="menu"
      style={{ width: MENU_ANCHO, paddingTop: insets.top, paddingBottom: insets.bottom, backgroundColor: PALETTE.superficie, borderRightWidth: 1, borderRightColor: PALETTE.linea }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space, padding: SIZE.space }}>
        <Image source={VACA} tintColor={PALETTE.marca} resizeMode="contain" style={{ width: SIZE.iconSize * 1.4, height: SIZE.iconSize * 1.4 }} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} maxFontSizeMultiplier={1.4} style={{ fontSize: SIZE.bodySize + 1, ...TITULO, color: PALETTE.tinta }}>
            {ES.nombre}
          </Text>
          <Text numberOfLines={2} style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.marca }}>
            {kitchen.displayName}
          </Text>
        </View>
      </View>
      <ScrollView style={{ flex: 1 }}>
        {menuDe(lleva, servicios, conPlatillos, poderes).map((fila) => (
          <Renglon key={fila.clave} fila={fila} ruta={ruta} cuenta={fila.clave === 'apartados' ? espera : 0} />
        ))}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: PALETTE.linea, paddingVertical: SIZE.rowGap / 2 }}>
        {alPie}
        {enVezDeMiCocina ?? <Renglon fila={AL_PIE} ruta={ruta} cuenta={0} />}
      </View>
    </View>
  );
}

function Renglon({ fila, ruta, cuenta }: { fila: FilaDeMenu; ruta: string; cuenta: number }) {
  const en = estaEn(fila, ruta);
  // ⚠️ FROM A TAB A ROOM OPENS OVER THE TABS; from a room the next one takes its place, so
  // *Volver* always lands on the tab she was on and the browser never piles rooms up.
  const abrir = () => {
    if (ruta === fila.ruta) return;
    if (esPestana(ruta)) router.navigate(fila.ruta);
    else router.dismissTo(fila.ruta);
  };
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={cuenta > 0 ? `${fila.label}, ${ES.apartados.cuentaAyuda(cuenta)}` : fila.label}
      accessibilityState={{ selected: en }}
      onPress={abrir}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.space,
        minHeight: 44,
        paddingHorizontal: SIZE.space,
        backgroundColor: en ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      <Icono name={fila.icono} size={SIZE.iconSize - 2} color={en ? PALETTE.accion : PALETTE.tintaApagada} />
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <Text numberOfLines={2} style={{ fontSize: SIZE.bodySize, fontWeight: en ? '700' : '500', color: en ? PALETTE.accion : PALETTE.tinta }}>
          {fila.label}
        </Text>
        {en ? <Trazo on color={PALETTE.accion} /> : null}
      </View>
      {cuenta > 0 ? <Cuenta n={cuenta} /> : null}
    </Pressable>
  );
}
