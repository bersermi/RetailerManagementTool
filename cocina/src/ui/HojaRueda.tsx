import { useEffect, type ReactNode } from 'react';
import { Keyboard, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alVolver } from '@/lib/atras';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { useHojaAncha } from '@/theme/useAncha';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE SHEET A WHEEL OPENS IN — its question, the wheel (`@/ui/Rueda`), what the choice does, said live, and *Listo*.
// Plan task `10.9o`. The veil and Android's back close it WITHOUT CHANGING ANYTHING; only *Listo* chooses.
//
// ⚠️ DRAWN OVER THE SCREEN, NOT IN A `Modal`, as *¿Cuántos días?* is (`@/ui/HojaDias`): one opens the other, and on
// Android a `Modal` still closing keeps the number pad from coming up. So it is the LAST child of the screen's own view,
// never inside a scroll. Mounted only while open: each opening starts from what she has.
// ⚠️ IT DOES NOT SCROLL, a wheel inside a scroll fights it: so its texts grow only to `TITULO_HASTA`, or at an iPhone's
// largest letters its question went out over the top of the screen.
// ============================================================================

export function HojaRueda({
  titulo,
  onCerrar,
  onListo,
  vivo,
  lineas = 2,
  arriba = null,
  pie = null,
  children,
}: {
  titulo: string;
  onCerrar: () => void;
  onListo: () => void;
  /** What the choice does, as it stands: one line, and a smaller one under it. */
  vivo: { readonly linea: ReactNode; readonly nota: string | null };
  /**
   * ⚠️ HOW MANY LINES `vivo` MAY TAKE, its small one under them — their room is kept whether or not it takes them: the sheet
   * grows upwards, so a line more would move the wheel under her finger.
   */
  lineas?: number;
  arriba?: ReactNode;
  pie?: { readonly texto: string; readonly onPress: () => void } | null;
  children: ReactNode;
}) {
  const ancha = useHojaAncha();
  const insets = useSafeAreaInsets();
  useEffect(() => {
    Keyboard.dismiss();
  }, []);
  useEffect(() => {
    const sub = alVolver(() => {
      onCerrar();
      return true;
    });
    return () => sub.remove();
  }, [onCerrar]);

  return (
    <View accessibilityViewIsModal style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ES.rueda.cerrar}
        onPress={onCerrar}
        style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(32, 29, 22, 0.45)' }]}
      />
      <View
        style={[
          {
            backgroundColor: PALETTE.fondo,
            borderTopLeftRadius: ESQUINA.hoja,
            borderTopRightRadius: ESQUINA.hoja,
            paddingHorizontal: SIZE.space * 1.5,
            paddingTop: SIZE.rowGap,
            paddingBottom: insets.bottom + SIZE.space * 1.5,
            gap: SIZE.space,
          },
          ancha,
        ]}
      >
        <View style={{ alignSelf: 'center', width: 36, height: 4, borderRadius: ESQUINA.marca, backgroundColor: PALETTE.linea }} />
        <Text accessibilityRole="header" maxFontSizeMultiplier={TITULO_HASTA} style={{ fontSize: SIZE.titleSize - 2, ...TITULO, color: PALETTE.tinta }}>
          {titulo}
        </Text>
        {arriba}
        {children}
        <View accessibilityLiveRegion="polite" style={{ gap: 4, minHeight: lineas * 22 + 22, alignItems: 'center' }}>
          <Text maxFontSizeMultiplier={TITULO_HASTA} style={{ fontSize: SIZE.bodySize, lineHeight: 22, textAlign: 'center', color: PALETTE.tinta }}>{vivo.linea}</Text>
          {vivo.nota !== null && (
            <Text maxFontSizeMultiplier={TITULO_HASTA} style={{ fontSize: SIZE.smallSize, lineHeight: 18, textAlign: 'center', color: PALETTE.tintaApagada }}>{vivo.nota}</Text>
          )}
        </View>
        <BotonLleno variante="principal" label={ES.rueda.listo} onPress={onListo} />
        {pie !== null && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={pie.texto}
            onPress={pie.onPress}
            style={{ minHeight: SIZE.tapTarget - 8, alignItems: 'center', justifyContent: 'center' }}
          >
            <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', textAlign: 'center', color: PALETTE.accion }}>{pie.texto}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
