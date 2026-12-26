import { router } from 'expo-router';
import { useState } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';

import { useTarjetas } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { sinDatos } from '@/auth/sinCuenta';
import { PISTA_KEY, hayPista } from '@/lib/pista';
import { deviceStore, readKey, writeKey } from '@/lib/store';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';

// `10.9p-iv`: *¿Estás en una cocina? Escanea su cartel* — over the list of *Cerca*, or over the postal code's box. When it
// shows is `@/lib/pista`'s; taken or put away, it does not come back.
export function PistaDelCartel() {
  const { session } = useAuth();
  const tarjetas = useTarjetas().data;
  const [quitada, setQuitada] = useState(() => readKey(deviceStore(), PISTA_KEY) !== null);
  const hay = hayPista({
    iphone: Platform.OS === 'ios',
    sinDatos: sinDatos(session?.user),
    quitada,
    tarjetas: tarjetas === undefined ? null : tarjetas.length,
  });
  if (!hay) return null;
  const quitar = () => {
    writeKey(deviceStore(), PISTA_KEY, 'si');
    setQuitada(true);
  };
  return (
    <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.accionSuave }}>
      <View style={{ gap: 2 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SIZE.rowGap }}>
          <Text style={{ flexShrink: 1, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.pista.titulo}</Text>
          <Pressable accessibilityRole="button" onPress={quitar} hitSlop={SIZE.rowGap}>
            <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.pista.quitar}</Text>
          </Pressable>
        </View>
        <Text style={{ fontSize: SIZE.smallSize, lineHeight: 20, color: PALETTE.tinta }}>{ES.pista.detalle}</Text>
      </View>
      <BotonLleno
        variante="principal"
        icon="camera-outline"
        label={ES.pista.escanear}
        onPress={() => {
          quitar();
          router.push('/escanear');
        }}
      />
    </View>
  );
}
