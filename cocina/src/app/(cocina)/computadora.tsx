import { useState } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { abreComputadoras, numeroAgrupado, soloDigitos } from '@/api/computadoras';
import { useKitchen, usePlace, usePuertaDeComputadora, useServicios, useSuRol } from '@/api/hooks';
import { podraTexto } from '@/lib/ayudante';
import { conEnter } from '@/lib/conEnter';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Formulario } from '@/ui/Formulario';
import { volverAMiCocina } from '@/ui/PantallaDeAjustes';
import { Text } from '@/ui/Texto';

// ============================================================================
// *ABRIR UNA COMPUTADORA* — THE OWNER TYPES THE NUMBER THE COUNTER'S COMPUTER SHOWS (`0139`, card
// wera-mx/pendientes#52), and it hands over and publishes as a helper until she closes it in *Quién
// trabaja aquí*. The same as Wera Tienda's page; the database refuses anyone else.
// ============================================================================
export default function Computadora() {
  const insets = useSafeAreaInsets();
  const kitchen = useKitchen();
  const lugar = usePlace(kitchen?.id ?? null).data?.id ?? null;
  const servicios = useServicios(kitchen?.id ?? null);
  const rol = useSuRol(kitchen?.id ?? null).data;
  // No row leads a helper here, a link does. While her place is still being read, the page is the usual one.
  const puede = rol === undefined || abreComputadoras(rol);
  const { abrir, busy } = usePuertaDeComputadora();
  const { avisar } = useNota();
  const [escrito, setEscrito] = useState('');
  const [problema, setProblema] = useState<string | null>(null);
  const lista = escrito.length === 6 && lugar !== null;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;

  async function abrirla() {
    if (!lista || busy) return;
    setProblema(null);
    const fallo = await abrir(lugar, escrito);
    if (fallo !== null) return setProblema(fallo);
    avisar(ES.computadoras.abierta);
    volverAMiCocina();
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        titulo={ES.computadoras.abrir}
        antetitulo={kitchen?.displayName ?? null}
        volver={{ label: ES.ajustes.volver, onPress: volverAMiCocina }}
      />
      <Formulario contentContainerStyle={{ padding: SIZE.space * 1.5, paddingBottom: SIZE.space * 3 + insets.bottom, gap: SIZE.space }}>
        {!puede ? (
          <Text style={texto}>{ES.computadoras.noPuedes}</Text>
        ) : (
          <>
            <Text style={texto}>{ES.computadoras.texto}</Text>
            <Campo
              cifra
              label={ES.computadoras.numero}
              value={numeroAgrupado(escrito)}
              onChangeText={(nuevo) => {
                setEscrito(soloDigitos(nuevo));
                setProblema(null);
              }}
              keyboardType="number-pad"
              onSubmitEditing={conEnter(() => void abrirla())}
              editable={!busy}
              autoFocus
            />
            {problema !== null && <Text style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>{problema}</Text>}
            <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{podraTexto(servicios.data)}</Text>
            {lista && <BotonLleno variante="principal" label={ES.computadoras.boton} busy={busy} onPress={() => void abrirla()} />}
          </>
        )}
      </Formulario>
    </View>
  );
}
