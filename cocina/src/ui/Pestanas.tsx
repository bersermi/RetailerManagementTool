import { Icono } from '@/ui/Icono';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EN_USO, type Pestana } from '@/navigation/pestanas';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { useAncha } from '@/theme/useAncha';
import { Trazo } from '@/ui/Mostrador';
import { QuienEsta } from '@/ui/QuienEres';
import { Cuenta } from '@/ui/Segmento';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE TAB BAR ITSELF. Plan task `10.5-v-c-i`: Itacate's bar (`itacate/src/ui/Pestanas.tsx`,
// `10.5-v-b`) copied, drawn as the family-shell page draws it: white, a line above, each
// tab its icon over its word; the one she is on in Wera Cocina's green, its word heavier
// and a pill of the green's tint behind its icon — never the colour alone (ADR-035
// §2.11's palette row).
//
// ⚠️ WERA'S JAVASCRIPT TABS (`expo-router/js-tabs`), the owner's ruling, with the bar
// drawn here rather than react-navigation's: the pill is the drawing, and the default
// bar has no room for it. ⚠️ IT DOES WHAT THE DEFAULT BAR DOES ON A PRESS — it tells
// the tab first (`tabPress`, which a screen may stop) and moves only if nobody did.
// The device's bottom inset is added under it, so the words never sit under the
// gesture bar or the home indicator. ⚠️ `10.5b-iv-a`: a tab may carry a count in a rust
// round over its glyph (`cuentas`) — *Apartados*' is what waits for her thumb. NO CHECK CAN
// SEE IT (§2.11): the phone is the instrument.
// ============================================================================

/** A count beside a tab's glyph, by its route — `10.5b-iv-a`: what waits for her thumb on *Apartados*. */
export type Cuentas = Partial<Record<Pestana['ruta'], number>>;

export function Pestanas({ state, navigation, cuentas = {}, visibles = EN_USO }: BottomTabBarProps & { cuentas?: Cuentas; visibles?: readonly Pestana[] }) {
  const insets = useSafeAreaInsets();
  // On a computer the menu stands at the left (`@/navigation/Marco`), and this would be a second one.
  if (useAncha()) return null;
  return (
    <View>
    <QuienEsta tira />
      <View
        accessibilityRole="tablist"
        style={{
          flexDirection: 'row',
          justifyContent: 'space-around',
          backgroundColor: PALETTE.superficie,
          borderTopWidth: 1,
          borderTopColor: PALETTE.linea,
          paddingTop: SIZE.rowGap - 2,
          paddingBottom: insets.bottom + SIZE.rowGap,
        }}
      >
        {state.routes.map((route, index) => {
          const pestana = visibles.find((una) => una.ruta === route.name);
          if (pestana === undefined) return null;
          const enUso = state.index === index;
          const color = enUso ? PALETTE.accion : PALETTE.tintaApagada;
          const cuenta = cuentas[pestana.ruta] ?? 0;
          const tocar = () => {
            const evento = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
            if (!enUso && !evento.defaultPrevented) navigation.navigate(route.name, route.params);
          };
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityLabel={cuenta > 0 ? `${pestana.label}, ${ES.apartados.cuentaAyuda(cuenta)}` : pestana.label}
              accessibilityState={{ selected: enUso }}
              onPress={tocar}
              style={{ flex: 1, maxWidth: 112, minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center', gap: 3 }}
            >
              <View
                style={{
                  width: 56,
                  height: 30,
                  alignItems: 'center',
                  justifyContent: 'center',
                  // ⚠️ `11.7-ii`: NO PILL — the tab she is on is its colour, a bolder word and, since
                  // `11.8-i`, the marker's stroke under it (`@/ui/Mostrador`'s `Trazo`). The box stays,
                  // in the bar's own white, so the count keeps its place over the icon.
                  backgroundColor: PALETTE.superficie,
                }}
              >
                <Icono name={pestana.icono} size={SIZE.iconSize} color={color} />
                {cuenta > 0 && (
                  <View style={{ position: 'absolute', top: -3, right: 4 }}>
                    <Cuenta n={cuenta} />
                  </View>
                )}
              </View>
              <Text style={{ fontSize: 12, fontWeight: enUso ? '700' : '500', color, textAlign: 'center' }} maxFontSizeMultiplier={TITULO_HASTA}>{pestana.label}</Text>
              <Trazo on={enUso} color={PALETTE.accion} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
