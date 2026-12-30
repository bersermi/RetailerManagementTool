import { Pressable, Text, View } from 'react-native';

import type { Dish, Kitchen, Offer } from '@/api/cocinas';
import { colorOf, defaultsFor } from '@/api/pagina';
import { ventanaTexto } from '@/lib/lista';
import { marcaDeOferta, seRecogeEn } from '@/lib/paginas';
import { HUES } from '@/theme/colores';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { MarcaPromocion } from '@/ui/BandaPromocion';
import { Dibujo } from '@/ui/Dibujo';
import { Foto } from '@/ui/Foto';
import { Precio, Quedan, Sorpresa } from '@/ui/Precio';

// ============================================================================
// ONE DISH UNDER *HOY*, ON HER PAGE — a row that opens the dish's page. Plan task
// `10.5-iv-a-ii`, proposal B's kitchen page as drawn: the dish's name (*Sorpresa* for
// a bag), its window, the price with the *vale* struck through and the saving,
// *Quedan 2*, and a square picture at the right — its photo, else her trade's drawing
// on her colour. ⚠️ It decides nothing: the words are `@/lib/lista`'s. ⚠️ SINCE `10.9g-iii` an offer that joined
// one of her promotions wears its mark after the name (the family-shell page's `.ptag.sm` on her page's rows).
// ============================================================================

const CUADRO = 76;

export function RenglonPlatillo({
  cocina,
  oferta,
  platillo,
  ahora,
  onPress,
  primero = false,
}: {
  cocina: Kitchen;
  oferta: Offer;
  platillo: Dish;
  ahora: Date;
  onPress: () => void;
  /** `11.7-ii`: the first row of her sheet — a `linea` goes between rows, never around them. */
  primero?: boolean;
}) {
  const color = colorOf(cocina.page, cocina.giro);
  const promocion = marcaDeOferta(cocina, oferta);
  const recoge = seRecogeEn(oferta);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={promocion === null ? platillo.name : `${platillo.name}. ${promocion.ayuda}`}
      onPress={onPress}
      style={({ pressed }) => ({
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: SIZE.space,
        paddingVertical: SIZE.space,
        borderTopWidth: primero ? 0 : 1,
        borderTopColor: PALETTE.linea,
        opacity: pressed ? 0.7 : 1,
      })}
    >
      <View style={{ flex: 1, gap: SIZE.rowGap / 2 }}>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: SIZE.rowGap }}>
          <Text style={{ flexShrink: 1, fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{platillo.name}</Text>
          {platillo.surprise && <Sorpresa />}
          {promocion !== null && <MarcaPromocion icono={promocion.icono} texto={promocion.texto} chica />}
        </View>
        <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{ventanaTexto(oferta, ahora)}</Text>
        {recoge !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{recoge}</Text>}
        <Precio platillo={platillo} color={color} />
        <View style={{ flexDirection: 'row' }}>
          <Quedan platillo={platillo} />
        </View>
      </View>
      <View style={{ width: CUADRO, height: CUADRO, borderRadius: ESQUINA.hoja, overflow: 'hidden', backgroundColor: HUES[color] }}>
        <Dibujo dibujo={defaultsFor(cocina.giro).dibujo} color={color} modo="cuadro" />
        <Foto path={platillo.photo} cocinaId={cocina.id} size="chica" />
      </View>
    </Pressable>
  );
}
