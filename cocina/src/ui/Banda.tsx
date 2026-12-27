// ============================================================================
// THE BAND AT THE TOP OF A SCREEN: a small line above, the title below. Plan tasks
// `10.4b-iii-a` and `10.4b-iii-b` (*Volver*).
//
// ⚠️ WERA'S `Banda` (`app/src/ui/Banda.tsx`), and since `10.5-v-c-i` its title face
// too: Nunito, loaded before the first screen (`@/theme/letra`), the owner's ruling of
// 2026-11-05 (*"Nunito titles in both apps, as Wera"*). Drawn by every screen of this app.
//
// ⚠️ *VOLVER* IS WERA'S TOO: a word with an arrow, top left, above the title —
// an iPhone has no back button, and a screen pushed on top needs a way back that
// a person can see. Without it the band is exactly what `10.4b-iii-a` drew.
// ============================================================================

import { usePathname } from 'expo-router';
import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { esDelMenu } from '@/navigation/menu';
import { letraEncabezado, letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { Text } from '@/ui/Texto';

export function Banda({
  titulo,
  antetitulo = null,
  volver = null,
  accion = null,
}: {
  titulo: string;
  antetitulo?: string | null;
  volver?: { readonly label: string; readonly onPress: () => void } | null;
  /** At the right of the title in a wide window: what saves the screen. ⚠️ Handed over only there. */
  accion?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const ancha = useAncha();
  const ruta = usePathname();
  if (ancha) return <BandaAncha titulo={titulo} antetitulo={antetitulo} volver={esDelMenu(ruta) ? null : volver} accion={accion} />;
  return (
    <View
      style={{
        backgroundColor: PALETTE.banda,
        paddingTop: insets.top + (volver !== null ? SIZE.rowGap : SIZE.space * 2),
        paddingBottom: SIZE.space + SIZE.rowGap,
        paddingHorizontal: SIZE.space * 2,
        gap: SIZE.rowGap / 2,
      }}
    >
      {volver !== null && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={volver.label}
          onPress={volver.onPress}
          hitSlop={SIZE.rowGap}
          style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', alignSelf: 'flex-start' }}
        >
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{`‹ ${volver.label}`}</Text>
        </Pressable>
      )}
      {antetitulo !== null && (
        <Text
          style={{ ...letraEncabezado(SIZE), color: PALETTE.marca }}
          // As the title under it: growing past it, the kitchen's name would read as the title.
          maxFontSizeMultiplier={TITULO_HASTA}
        >
          {antetitulo}
        </Text>
      )}
      <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }} maxFontSizeMultiplier={TITULO_HASTA}>
        {titulo}
      </Text>
    </View>
  );
}

/** Beside the menu: the same words in less height, and no *Volver* where the menu is the way back (card wera-mx/pendientes#55). */
function BandaAncha({
  titulo,
  antetitulo,
  volver,
  accion,
}: {
  titulo: string;
  antetitulo: string | null;
  volver: { readonly label: string; readonly onPress: () => void } | null;
  accion: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: SIZE.space, paddingHorizontal: SIZE.space * 1.5, paddingTop: insets.top + SIZE.space * 1.5, paddingBottom: SIZE.space }}>
      <View style={{ flex: 1, gap: 2 }}>
        {volver !== null && (
          <Pressable accessibilityRole="button" accessibilityLabel={volver.label} onPress={volver.onPress} hitSlop={SIZE.rowGap} style={{ alignSelf: 'flex-start', paddingBottom: SIZE.rowGap / 2 }}>
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{`‹ ${volver.label}`}</Text>
          </Pressable>
        )}
        {antetitulo !== null && <Text style={{ ...letraEncabezado(SIZE), color: PALETTE.marca }}>{antetitulo}</Text>}
        <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }}>
          {titulo}
        </Text>
      </View>
      {accion}
    </View>
  );
}
