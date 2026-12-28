import { router } from 'expo-router';
import { View } from 'react-native';

import { dejaTexto, nombresJuntos, rangoTexto, type CostoDePlatillo } from '@/lib/costos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

/**
 * What a dish costs now and what it leaves, by size, under what it takes. Card 185, on `0143`.
 * ⚠️ With a price missing it says which, and no amount. What it says is `@/lib/costos`'s.
 */
export function CuantoCuesta({ costo }: { costo: CostoDePlatillo }) {
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta } as const;
  const quieto = { fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada } as const;
  const falta = costo.faltan.length > 0;
  const cambia = costo.porTamano.some((t) => t.costo !== null && Math.round(t.costo.de) !== Math.round(t.costo.a));
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.costos.titulo}
      </Text>
      <View style={{ gap: SIZE.space, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {falta ? (
          <View>
            <Text style={{ ...texto, fontWeight: '600' }}>{ES.costos.noSabemos}</Text>
            <Text style={texto}>{ES.costos.faltaPrecio(nombresJuntos(costo.faltan))}</Text>
            <Enlace texto={ES.costos.anotar} onPress={() => router.push('/compras')} />
          </View>
        ) : (
          <>
            {costo.porTamano.map((t) => (
              <View key={t.tamano ?? ''} accessible style={{ gap: 2 }}>
                <Text style={{ ...texto, fontWeight: '700' }}>{[t.nombre, t.costo === null ? null : `${ES.costos.cuesta} ${rangoTexto(t.costo)}`].filter((x) => x !== null).join('. ')}</Text>
                <Text style={texto}>{dejaTexto(t)}</Text>
              </View>
            ))}
            <Text style={quieto}>
              {[costo.aparte.length > 0 ? `${ES.costos.sinContar(nombresJuntos(costo.aparte))}.` : null, cambia ? ES.costos.segun : null, ES.costos.comoSeSabe].filter((x) => x !== null).join(' ')}
            </Text>
          </>
        )}
      </View>
    </View>
  );
}
