import { Icono } from '@/ui/Icono';
import { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';

import { asiFuncionaVisible, asiFuncionaVisto, useMemoria } from '@/lib/empujones';
import { PASOS_DE, type ConAsiFunciona } from '@/lib/loQueUsas';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { Text } from '@/ui/Texto';

// ============================================================================
// *ASÍ FUNCIONA* — THREE PICTURES, THE FIRST TIME SHE OPENS A FEATURE (the family-shell page's
// `strip`). Plan task `10.9a-iii`, the owner's nudges (ruled 2026-11-17: *"he wants to see it
// drawn"*): at the top of the feature's one screen, each step a picture with its number and a line,
// a ✕ — gone after she uses the feature or closes it, on this phone (`@/lib/empujones`).
//
// ⚠️ BUILT HERE, DRAWN BY EACH FEATURE'S ROW (`10.9e`, `10.9f`, `10.9g`): its screen calls
// `useAsiFunciona(kitchenId, servicio)`, draws `<AsiFunciona>` while `visible`, and calls `usado()`
// the first time she does what the feature is for. Nothing draws it today — no feature is built.
// ============================================================================

/** Whether the strip shows on this phone, and the two ways it goes for good. */
export function useAsiFunciona(kitchenId: string, servicio: ConAsiFunciona) {
  const [memoria, cambiar] = useMemoria(kitchenId);
  const [sigue, setSigue] = useState(false);
  const usado = useCallback(() => cambiar((m) => asiFuncionaVisto(m, servicio)), [cambiar, servicio]);
  const visible = asiFuncionaVisible(memoria, servicio);
  // ⚠️ Where she taps down a list, the strip over it stays until she leaves: gone at the first tap, the second
  // lands on another row (the walk of 2026-12-27, on *Insumos*).
  const usadoAqui = () => {
    if (visible) setSigue(true);
    usado();
  };
  const cerrar = () => {
    setSigue(false);
    usado();
  };
  return { visible: visible || sigue, usado, usadoAqui, cerrar } as const;
}

/**
 * What an empty room draws: the strip while there is nothing in it, and never again once there was something or
 * she closed it. ⚠️ `vacia` is `undefined` while it is still being read: a room not read yet is not an empty one.
 */
export function AsiFuncionaVacia({ kitchenId, servicio, vacia }: { kitchenId: string; servicio: ConAsiFunciona; vacia: boolean | undefined }) {
  const { visible, usado, cerrar } = useAsiFunciona(kitchenId, servicio);
  const yaHubo = vacia === false && visible;
  useEffect(() => {
    if (yaHubo) usado();
  }, [yaHubo, usado]);
  return visible && vacia === true ? <AsiFunciona servicio={servicio} onCerrar={cerrar} /> : null;
}

/** `onCerrar` `null`: read again where she looked for it (`@/ui/ComoSeUsa`), under the feature's own name and with nothing to close. */
export function AsiFunciona({ servicio, titulo = ES.asiFunciona.titulo, onCerrar }: { servicio: ConAsiFunciona; titulo?: string; onCerrar: (() => void) | null }) {
  const pasos = ES.asiFunciona.pasos[servicio];
  return (
    <View
      style={{
        gap: SIZE.rowGap,
        padding: SIZE.space,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.accionSuave,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
        <Text style={{ ...letraEncabezado(SIZE), flex: 1, color: PALETTE.accion }} maxFontSizeMultiplier={TITULO_HASTA}>
          {titulo}
        </Text>
        {onCerrar !== null && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${ES.asiFunciona.cerrar}: ${ES.asiFunciona.titulo}`}
            onPress={onCerrar}
            hitSlop={SIZE.rowGap}
            style={{ width: SIZE.tapTarget - 12, height: SIZE.tapTarget - 12, alignItems: 'center', justifyContent: 'center' }}
          >
            <Icono name="close" size={16} color={PALETTE.tintaApagada} />
          </Pressable>
        )}
      </View>
      {pasos.map((texto, n) => (
        <View key={texto} style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space }}>
          <View
            style={{
              width: 44,
              height: 44,
              borderRadius: 22,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: PALETTE.superficie,
            }}
          >
            <Icono name={PASOS_DE[servicio][n]} size={24} color={PALETTE.accion} />
            <View
              style={{
                position: 'absolute',
                top: -2,
                right: -2,
                width: 18,
                height: 18,
                borderRadius: 9,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: PALETTE.accion,
              }}
            >
              <Text style={{ fontSize: 11, fontWeight: '800', color: PALETTE.sobreAccion }} maxFontSizeMultiplier={1}>{n + 1}</Text>
            </View>
          </View>
          <Text style={{ flex: 1, fontSize: SIZE.bodySize - 1, lineHeight: 20, color: PALETTE.tinta }}>{texto}</Text>
        </View>
      ))}
    </View>
  );
}
