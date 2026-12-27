// ============================================================================
// THE FILLED BUTTON. Plan task `10.4b-iii-a`.
//
// ⚠️ WERA'S `BotonLleno` (`app/src/ui/BotonLleno.tsx`) at Wera's normal size:
// `principal` is the one thing a screen is for, `suave` beside it, `discreto` a
// way out (*Cerrar sesión*). `busy` shows a wheel and takes no second tap — a
// second tap is a second round trip. Drawn by every screen of this app.
// ============================================================================

import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { ActivityIndicator, Pressable } from 'react-native';

import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

export function BotonLleno({
  label,
  onPress,
  icon,
  busy = false,
  variante = 'suave',
}: {
  label: string;
  onPress: () => void;
  icon?: NombreIcono;
  busy?: boolean;
  variante?: 'suave' | 'principal' | 'discreto';
}) {
  const ground =
    variante === 'principal' ? PALETTE.accion : variante === 'discreto' ? PALETTE.superficie : PALETTE.accionSuave;
  const edge = variante === 'discreto' ? PALETTE.linea : PALETTE.accion;
  const ink = variante === 'principal' ? PALETTE.superficie : variante === 'discreto' ? PALETTE.tinta : PALETTE.accion;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: busy }}
      disabled={busy}
      onPress={onPress}
      style={{
        minHeight: SIZE.tapTarget,
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: SIZE.rowGap,
        paddingHorizontal: SIZE.space,
        borderRadius: ESQUINA.boton,
        borderWidth: 1,
        borderColor: edge,
        backgroundColor: ground,
        opacity: busy ? 0.6 : 1,
      }}
    >
      {busy ? (
        <ActivityIndicator color={ink} />
      ) : icon ? (
        <Icono name={icon} size={SIZE.iconSize} color={ink} />
      ) : null}
      <Text style={{ flexShrink: 1, textAlign: 'center', fontSize: SIZE.bodySize, fontWeight: variante === 'principal' ? '700' : '600', color: ink }}>
        {label}
      </Text>
    </Pressable>
  );
}
