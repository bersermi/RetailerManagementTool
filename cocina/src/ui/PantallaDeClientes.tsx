import { View } from 'react-native';

import { usePantallaDeClientes } from '@/lib/pantallaDeClientes';
import { ES } from '@/strings';
import { letraEncabezado } from '@/theme/letra';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';

// ============================================================================
// A WINDOW FOR HER CUSTOMERS, from *Sellar* in a wide window (card wera-mx/pendientes#55): opened
// here, turned to them on a second screen, and the code put up in it from here. On a phone there
// is no second window, and nothing is drawn.
// ============================================================================

export function PantallaDeClientes() {
  const pantalla = usePantallaDeClientes();
  if (pantalla === null) return null;
  const T = ES.clientes;
  return (
    <View style={{ gap: SIZE.space, padding: SIZE.space * 1.25, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {T.titulo}
      </Text>
      <Text style={{ fontSize: SIZE.bodySize - 1, lineHeight: 21, color: PALETTE.tintaApagada }}>{pantalla.abierta ? T.abierta : T.detalle}</Text>
      {pantalla.abierta ? (
        <BotonLleno
          variante={pantalla.conCodigo ? 'discreto' : 'suave'}
          icon="qrcode"
          label={pantalla.conCodigo ? T.quitar : T.mostrar}
          onPress={() => pantalla.mostrarCodigo(!pantalla.conCodigo)}
        />
      ) : (
        <BotonLleno variante="discreto" label={T.abrir} onPress={pantalla.abrir} />
      )}
    </View>
  );
}
