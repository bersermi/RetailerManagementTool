import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, View } from 'react-native';

import { useCajas, usePoderes, useServicios } from '@/api/hooks';
import { sePuede } from '@/api/poderes';
import { abiertas, cualesTexto, deAqui, guardarDeAqui, nombreDeCaja, paraCobrar, repetidas, usaCaja } from '@/lib/caja';
import { fecha } from '@/lib/pedidos';
import { deviceStore } from '@/lib/store';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Ficha } from '@/ui/Ficha';
import { Enlace } from '@/ui/Paso';

/**
 * Card 156: over what she sells, once a day on this phone, that no till is open. ⚠️ IT STOPS NOTHING: it is a line with a
 * way to the till, and the sale goes on under it. Not read, nothing is said.
 * ⚠️ And to everybody, while it lasts, that two are open with one name: their cash is being divided.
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
  const iguales = usa && cajas !== undefined ? repetidas(cajas) : [];
  const [vistas, setVistas] = useState('');
  const estas = iguales.map((c) => c.id).join();
  if (iguales.length > 0 && estas !== vistas) {
    return (
      <View accessibilityLiveRegion="polite" style={{ gap: 2, padding: SIZE.space, paddingBottom: SIZE.rowGap, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.caja.dosIguales(cualesTexto(iguales, ahora))}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 2 }}>
          <Enlace texto={ES.caja.verlas} onPress={() => router.push('/caja')} />
          <Enlace apagado texto={ES.caja.ahoraNo} onPress={() => setVistas(estas)} />
        </View>
      </View>
    );
  }
  // ⚠️ With more than one open and none said, what it charges in cash would be of none: asked here, over the sale.
  const [, elegir] = useState('');
  if (usa && cajas !== undefined && abiertas(cajas).length > 1 && paraCobrar(cajas, deAqui(deviceStore(), kitchenId).elegida) === undefined) {
    return (
      <View style={{ gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '600', color: PALETTE.tinta }}>{ES.caja.cual}</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel={ES.caja.cual} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
          {abiertas(cajas).map((c) => (
            <Ficha
              key={c.id}
              texto={nombreDeCaja(c, iguales, ahora)}
              on={false}
              disabled={false}
              onPress={() => {
                guardarDeAqui(deviceStore(), kitchenId, { elegida: c.id });
                elegir(c.id);
              }}
            />
          ))}
        </View>
      </View>
    );
  }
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
