import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { useElegirServicios } from '@/api/hooks';
import { conMosaico, type Elegible } from '@/lib/loQueUsas';
import { useNota } from '@/lib/NotaProvider';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

/** The way out of a tool, at the foot of its own screen: off, it leaves *Hoy* with nothing deleted, and comes back from the toast. The owner's alone. */
export function DejarDeUsar({ kitchenId, servicio }: { kitchenId: string; servicio: Elegible }) {
  const t = ES.loQueUsas;
  const { elegir, busy } = useElegirServicios(kitchenId);
  const { avisar } = useNota();
  const [problema, setProblema] = useState<string | null>(null);
  const nombre = t.nombre[servicio];
  async function dejar() {
    setProblema(null);
    const fallo = await elegir({ [servicio]: 'off' });
    if (fallo !== null) return setProblema(fallo);
    const enHoy = conMosaico(servicio);
    router.dismissTo(enHoy ? '/' : '/mi-cocina');
    avisar(enHoy ? t.dejado(nombre) : t.dejadoSinMosaico(nombre), () => elegir({ [servicio]: 'on' }), { hecho: enHoy ? t.volvio(nombre) : t.volvioSinMosaico(nombre), fallo: t.noVolvio });
  }
  return (
    <View style={{ alignItems: 'flex-start' }}>
      {problema !== null && <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.error }}>{problema}</Text>}
      <Enlace apagado texto={busy ? t.dejando : t.dejar(nombre)} onPress={() => void (busy ? undefined : dejar())} />
    </View>
  );
}
