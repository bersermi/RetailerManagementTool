// ============================================================================
// WHAT STANDS OVER THE SCREEN OF A COMPUTER WHILE NOTHING MAY BE RECORDED (`@/lib/useDetenida`
// says when). ⚠️ THE SCREEN STAYS UNDER IT, inert, so what she was typing is there when it goes.
// ============================================================================

import { View } from 'react-native';

import { useCola } from '@/lib/cola';
import { queued } from '@/lib/connectivityMonitor';
import type { Detencion } from '@/lib/useDetenida';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { HOJA_ANCHO } from '@/theme/ventanaAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';

const PALABRAS = {
  'otra-ventana': ES.computadora.otraVentana,
  'sin-internet': ES.computadora.sinInternet,
  'no-guarda': ES.computadora.noGuarda,
} as const;

export function Detenida({ por }: { por: Detencion }) {
  const faltan = useCola().envios.length;
  const palabras = PALABRAS[por];
  return (
    <View
      style={{
        position: 'absolute',
        left: 0,
        right: 0,
        top: 0,
        bottom: 0,
        alignItems: 'center',
        justifyContent: 'center',
        padding: SIZE.space,
        backgroundColor: 'rgba(32, 29, 22, 0.45)',
      }}
    >
      <View
        accessibilityRole="alert"
        style={{
          width: '100%',
          maxWidth: HOJA_ANCHO,
          gap: SIZE.space,
          padding: SIZE.space * 1.5,
          borderRadius: ESQUINA.hoja,
          backgroundColor: PALETTE.superficie,
        }}
      >
        <Text style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }}>{palabras.titulo}</Text>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{palabras.texto}</Text>
        {faltan > 0 && por !== 'otra-ventana' ? (
          <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{ES.computadora.porEnviar(faltan)}</Text>
        ) : null}
        {por === 'otra-ventana' ? null : <BotonLleno variante="principal" label={ES.computadora.reintentar} onPress={queued} />}
      </View>
    </View>
  );
}
