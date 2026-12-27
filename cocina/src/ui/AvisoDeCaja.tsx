import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useCajas, usePoderes, useServicios } from '@/api/hooks';
import { sePuede } from '@/api/poderes';
import { abiertas, deAqui, guardarDeAqui, usaCaja } from '@/lib/caja';
import { fecha } from '@/lib/pedidos';
import { deviceStore } from '@/lib/store';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';

/**
 * Card 156: over what she sells, once a day on this phone, that no till is open. ⚠️ IT STOPS NOTHING: it is a line with a
 * way to the till, and the sale goes on under it. Not read, nothing is said.
 */
export function AvisoDeCaja({ kitchenId, ahora }: { kitchenId: string; ahora: Date }) {
  const usa = usaCaja(useServicios(kitchenId).data);
  // To who opens it, and to nobody else.
  const laAbre = sePuede(usePoderes(kitchenId), 'caja');
  const cajas = useCajas(kitchenId, { activa: usa }).data;
  const hoy = fecha(ahora);
  // Kept while this screen is up, though the day is written down as soon as it is seen.
  const [cerrado, setCerrado] = useState(() => deAqui(deviceStore(), kitchenId).avisado === hoy);
  const sale = !cerrado && usa && laAbre && cajas !== undefined && cajas.seOfrece && abiertas(cajas).length === 0;
  useEffect(() => {
    if (sale) guardarDeAqui(deviceStore(), kitchenId, { avisado: hoy });
  }, [sale, kitchenId, hoy]);
  if (!sale) return null;
  return (
    <View accessibilityLiveRegion="polite" style={{ gap: 2, padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
      <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.caja.aviso}</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
        <Enlace texto={ES.caja.abrir} onPress={() => router.push('/caja')} />
        <Enlace apagado texto={ES.caja.ahoraNo} onPress={() => setCerrado(true)} />
      </View>
    </View>
  );
}
