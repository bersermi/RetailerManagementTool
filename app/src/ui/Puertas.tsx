// ============================================================================
// THE TWO DOORS — `8g`, the owner's ruling of 2026-10-21: *"We will do the 2
// door version."* Opening a shop, or joining one she was invited to, and a
// quiet way back in under them. No sentence under either door: the icon and
// the words say it (his rule since Proveedores: *"better for things to be
// intuitive"*).
//
// Drawn on the welcome (`(auth)/hola`) and on the landing, for a signed-in
// account that came by neither door (a second phone).
// ============================================================================
import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { Texto as Text } from '@/ui/Texto';
import { Pressable, View } from 'react-native';

import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { PALETTE } from '@/theme/palette';
import { ESQUINA, letraHasta } from '@/theme/density';

export function Puertas({
  onAbrir,
  onInvitada,
  onEntrar = null,
  onMostrador = null,
}: {
  onAbrir: () => void;
  onInvitada: () => void;
  /** *¿Ya tienes cuenta? Entrar* — absent once she is signed in. */
  onEntrar?: (() => void) | null;
  /** The counter's computer (`0139`): on a computer, and only on the welcome. */
  onMostrador?: (() => void) | null;
}) {
  const { scale } = useDensity();

  const puerta = (label: string, icon: NombreIcono, lleno: boolean, onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: scale.tapTarget + scale.space + scale.rowGap,
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.space,
        paddingHorizontal: scale.space + scale.rowGap,
        paddingVertical: scale.rowGap / 2,
        borderRadius: ESQUINA.boton,
        borderWidth: 1.5,
        borderColor: PALETTE.accion,
        backgroundColor: lleno ? PALETTE.accion : PALETTE.superficie,
        opacity: pressed ? 0.85 : 1,
      })}
    >
      <Icono name={icon} size={scale.iconSize} color={lleno ? PALETTE.superficie : PALETTE.accion} />
      <Text
        maxFontSizeMultiplier={letraHasta(scale)}
        style={{
          flex: 1,
          fontSize: scale.bodySize + scale.rowGap / 4,
          fontWeight: '700',
          color: lleno ? PALETTE.superficie : PALETTE.accion,
        }}
      >
        {label}
      </Text>
      <Icono
        name="chevron-right"
        size={scale.iconSize}
        color={lleno ? PALETTE.superficie : PALETTE.accion}
      />
    </Pressable>
  );

  return (
    <View style={{ gap: scale.space }}>
      {puerta(ES.hola.abrir, 'storefront-outline', true, onAbrir)}
      {puerta(ES.hola.invitada, 'key-outline', false, onInvitada)}
      {onEntrar !== null && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${ES.hola.yaTengo} ${ES.hola.entrar}`}
          onPress={onEntrar}
          style={{ minHeight: scale.tapTarget, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text
            maxFontSizeMultiplier={letraHasta(scale)}
            style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' }}
          >
            {`${ES.hola.yaTengo} `}
            <Text maxFontSizeMultiplier={letraHasta(scale)} style={{ fontWeight: '700', color: PALETTE.accion }}>{ES.hola.entrar}</Text>
          </Text>
        </Pressable>
      )}
      {onMostrador !== null && (
        <Pressable
          accessibilityRole="button"
          onPress={onMostrador}
          style={{ minHeight: scale.tapTarget, alignItems: 'center', justifyContent: 'center' }}
        >
          <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.accion }}>
            {ES.computadora.mostrador.puerta}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
