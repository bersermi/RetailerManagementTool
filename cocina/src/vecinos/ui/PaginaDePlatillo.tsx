import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/ui/Texto';
import type { Dish, Kitchen, Offer } from '@/vecinos/cocinas';
import { colorOf, defaultsFor } from '@/api/pagina';
import { ventanaTexto } from '@/vecinos/lista';
import { alergiaDe, bandaVistaDe, calleDe, cocinaEn, comerTexto, comoLlegarUrl, etiquetasDe, pagosTexto, promocionDe } from '@/vecinos/paginas';
import { VECINOS as ES } from '@/strings';
import { HUES } from '@/theme/colores';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Atras } from '@/vecinos/ui/Atras';
import { BandaPromocion } from '@/ui/BandaPromocion';
import { Dibujo } from '@/ui/Dibujo';
import { Enlace } from '@/vecinos/ui/Enlace';
import { FilaCocina } from '@/vecinos/ui/FilaCocina';
import { Foto } from '@/vecinos/ui/Foto';
import { Precio, Quedan, Sorpresa } from '@/vecinos/ui/Precio';

// ============================================================================
// A DISH'S PAGE, AS IT IS DRAWN — *Así la ven*.
// ⚠️ ITACATE'S `itacate/src/ui/PaginaDePlatillo.tsx`, COPIED — plan task `10.5-v-c-ii`:
// *Así la ven* and *Ver como la ven* are Itacate's two pages inside Wera Cocina, one
// and the same screen, so this file is Itacate's below its imports, and
// `test/vecinos.test.ts` holds it there code for code. A change is made in Itacate's
// file and copied here in the same PR, or that test is red. Only its imports differ:
// Itacate's parts and words live under `@/vecinos/` and `VECINOS` here.
// ============================================================================

/** The photo's shape here: taller than the list's strip, most of the square she took. */
const FOTO = 4 / 3;

const MARGEN = SIZE.space * 1.5;

export function PaginaDePlatillo({
  cocina,
  oferta,
  platillo,
  distancia,
  ahora,
  onCocina,
  atras = true,
  pie = null,
  eligen = null,
}: {
  cocina: Kitchen;
  oferta: Offer;
  platillo: Dish;
  /** How far her kitchen is, in words, or `null` when it is not known. */
  distancia: string | null;
  ahora: Date;
  onCocina: () => void;
  /** The way back over the photo — none where a bar above the page closes it. */
  atras?: boolean;
  /** What stands under the page, fixed at the screen's foot — Itacate's *Apartar*. */
  pie?: ReactNode;
  /** Card 133: what she will choose when she reserves, in words, or `null`. */
  eligen?: string | null;
}) {
  const insets = useSafeAreaInsets();
  const color = colorOf(cocina.page, cocina.giro);
  const etiquetas = etiquetasDe(platillo);
  const alergia = alergiaDe(platillo);
  // Card 249: where this offer is picked up.
  const donde = cocinaEn(cocina, oferta);
  const calle = calleDe(donde.address);
  const llegar = comoLlegarUrl(donde);
  const comer = comerTexto(platillo);
  const promocion = promocionDe(cocina, oferta);
  const banda = promocion === null ? null : bandaVistaDe(promocion, ahora);
  const [condiciones, setCondiciones] = useState(false);

  return (
    // The clock's room is the frame's, never the scroll's: what is scrolled ends below it (card 116).
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo, paddingTop: insets.top }}>
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ paddingBottom: (pie === null ? insets.bottom : 0) + SIZE.space * 3 }}
      >
        <View style={{ width: '100%', aspectRatio: FOTO, overflow: 'hidden', backgroundColor: HUES[color] }}>
          <Dibujo dibujo={defaultsFor(cocina.giro).dibujo} color={color} modo="portada" />
          <Foto path={platillo.photo} cocinaId={cocina.id} size="grande" />
          {atras && <Atras />}
        </View>

        <View style={{ paddingHorizontal: MARGEN, paddingTop: SIZE.rowGap, gap: SIZE.space }}>
          <FilaCocina cocina={cocina} distancia={distancia} onPress={onCocina} />

          <View style={{ gap: SIZE.rowGap / 2 }}>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.rowGap }}>
              <Text accessibilityRole="header" style={{ flexShrink: 1, ...letraTitulo(SIZE), color: PALETTE.tinta }}>
                {platillo.name}
              </Text>
              {platillo.surprise && <Sorpresa />}
            </View>
            {platillo.description !== null && (
              <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{platillo.description}</Text>
            )}
            {eligen !== null && <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '600', color: PALETTE.tinta }}>{eligen}</Text>}
          </View>

          {etiquetas.length > 0 && (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap / 2 }}>
              {etiquetas.map((etiqueta) => (
                <Text
                  key={etiqueta}
                  style={{
                    fontSize: SIZE.smallSize,
                    color: PALETTE.tinta,
                    borderWidth: 1,
                    borderColor: PALETTE.linea,
                    backgroundColor: PALETTE.superficie,
                    borderRadius: ESQUINA.chip,
                    paddingHorizontal: 10,
                    paddingVertical: 3,
                    overflow: 'hidden',
                  }}
                >
                  {etiqueta}
                </Text>
              ))}
            </View>
          )}

          {alergia !== null && (
            <Text
              style={{
                fontSize: SIZE.smallSize,
                lineHeight: 19,
                color: PALETTE.tinta,
                backgroundColor: PALETTE.superficie,
                borderRadius: ESQUINA.hoja,
                paddingHorizontal: SIZE.space - 2,
                paddingVertical: SIZE.rowGap,
                overflow: 'hidden',
              }}
            >
              {alergia}
            </Text>
          )}

          {banda !== null && (
            <View style={{ gap: SIZE.rowGap / 2 }}>
              <BandaPromocion
                icono={banda.icono}
                marca={banda.marca}
                hasta={banda.hasta}
                cuando={banda.cuando}
                loQue={banda.loQue}
                mas={banda.mas}
                condiciones={condiciones ? ES.pagina.ocultarCondiciones : ES.pagina.condiciones}
                onCondiciones={() => setCondiciones((antes) => !antes)}
              />
              {condiciones && (
                <Text style={{ paddingHorizontal: SIZE.space, fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>
                  {banda.condiciones}
                </Text>
              )}
            </View>
          )}

          <Precio platillo={platillo} color={color} grande />

          <View style={{ borderTopWidth: 1, borderTopColor: PALETTE.linea, paddingTop: SIZE.space, gap: SIZE.rowGap }}>
            <Renglon icono="clock-outline">
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.rowGap }}>
                <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ventanaTexto(oferta, ahora)}</Text>
                <Quedan platillo={platillo} />
              </View>
              <Text style={{ fontSize: SIZE.smallSize, lineHeight: 20, color: PALETTE.tintaApagada }}>{ES.platillo.apartaYPasa}</Text>
            </Renglon>
            <Renglon icono={comer.plato ? 'silverware-fork-knife' : 'shopping-outline'}>
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{comer.titulo}</Text>
              <Text style={{ fontSize: SIZE.smallSize, lineHeight: 20, color: PALETTE.tintaApagada }}>{comer.detalle}</Text>
            </Renglon>
            <Renglon icono="cash">
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{ES.platillo.pagasEnLaCocina}</Text>
              <Text style={{ fontSize: SIZE.smallSize, lineHeight: 20, color: PALETTE.tintaApagada }}>{pagosTexto(cocina)}</Text>
            </Renglon>
            {(calle !== null || donde.directions !== null) && (
              <Renglon icono="map-marker-outline">
                {calle !== null && <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{calle}</Text>}
                {donde.directions !== null && (
                  <Text style={{ fontSize: SIZE.smallSize, lineHeight: 20, color: PALETTE.tintaApagada }}>{donde.directions}</Text>
                )}
              </Renglon>
            )}
            {llegar !== null && <Enlace texto={ES.pagina.comoLlegar} ayuda={ES.pagina.comoLlegarAyuda} url={llegar} />}
          </View>
        </View>
      </ScrollView>
      {pie}
    </View>
  );
}

/** One line of the dish's facts: a small icon, and what it says beside it. */
function Renglon({
  icono,
  children,
}: {
  icono: NombreIcono;
  children: ReactNode;
}) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.rowGap }}>
      <Icono name={icono} size={SIZE.iconSize - 4} color={PALETTE.tintaApagada} style={{ marginTop: 1 }} />
      <View style={{ flex: 1, gap: SIZE.rowGap / 2 }}>{children}</View>
    </View>
  );
}
