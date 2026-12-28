import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { Pressable, View } from 'react-native';

import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

// ============================================================================
// A PROMOTION'S BAND AND ITS MARK — WERA COCINA'S, COPIED (`cocina/src/ui/BandaPromocion.tsx`, `10.9g-ii`). Plan
// task `10.9g-iii`: what a fonda was shown in *Así la verán en tu página* is what her neighbour sees — the band on
// her page and on a dish that joined it, the mark on that dish in *Cerca*, on her page and in *Mis cocinas*.
// ⚠️ TERRACOTTA, NEVER THE ACTION'S COLOUR (the drawing: *"Promotions use the brand's terracotta, never the action
// colour"*) — the mark on the terracotta, the band on its tint (`PALETTE.marcaSuave`, Wera Cocina's value).
// ⚠️ A COPY, CODE FOR CODE: `test/gemelos.test.ts` holds it to its twin — a change there is made here in the same
// PR. It takes every word and its picture from its caller (`@/lib/paginas`). NO CHECK CAN SEE IT (ADR-035 §2.11):
// the phone is its instrument.
// ============================================================================

/** The mark an offer wears, and the band's head: the kind's picture and its word, white on terracotta. */
export function MarcaPromocion({ icono, texto, chica = false }: { icono: NombreIcono; texto: string; chica?: boolean }) {
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        paddingHorizontal: chica ? 6 : 7,
        paddingVertical: chica ? 3 : 4,
        borderRadius: ESQUINA.chip,
        backgroundColor: PALETTE.marca,
      }}
    >
      <Icono name={icono} size={chica ? 12 : 14} color={PALETTE.superficie} />
      <Text numberOfLines={1} style={{ flexShrink: 1, fontSize: chica ? 11 : 12, fontWeight: '700', color: PALETTE.superficie }}>
        {texto}
      </Text>
    </View>
  );
}

/**
 * The band: the mark and *hasta el …*, what she offers, more, and *Condiciones* — a link when `onCondiciones`
 * is given, its words when the band is a preview and nothing on it opens.
 */
export function BandaPromocion({
  icono,
  marca,
  hasta,
  cuando,
  loQue,
  mas,
  condiciones,
  onCondiciones = null,
}: {
  icono: NombreIcono;
  marca: string;
  hasta: string | null;
  cuando: string | null;
  loQue: string;
  mas: string | null;
  condiciones: string;
  onCondiciones?: (() => void) | null;
}) {
  return (
    <View
      style={{
        gap: 4,
        paddingHorizontal: SIZE.space,
        paddingVertical: SIZE.space - 1,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.marcaSuave,
      }}
    >
      {/* ⚠️ With large text the two do not fit in one line: the date drops under the mark (it was covered by it). */}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: SIZE.rowGap, rowGap: 4 }}>
        <View style={{ flexShrink: 1 }}>
          <MarcaPromocion icono={icono} texto={marca} />
        </View>
        {hasta !== null && <Text style={{ fontSize: SIZE.smallSize - 1, fontWeight: '600', color: PALETTE.marca }}>{hasta}</Text>}
      </View>
      {cuando !== null && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.marca }}>{cuando}</Text>}
      <Text style={{ fontSize: SIZE.bodySize, ...TITULO, color: PALETTE.tinta }}>{loQue}</Text>
      {mas !== null && <Text style={{ fontSize: SIZE.smallSize - 0.5, lineHeight: 18, color: PALETTE.tinta }}>{mas}</Text>}
      {onCondiciones !== null ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={condiciones}
          onPress={onCondiciones}
          hitSlop={SIZE.rowGap}
          style={{ alignSelf: 'flex-start', paddingTop: 2 }}
        >
          <Text style={{ fontSize: SIZE.smallSize - 1, fontWeight: '700', color: PALETTE.marca, textDecorationLine: 'underline' }}>{condiciones}</Text>
        </Pressable>
      ) : (
        <Text style={{ paddingTop: 2, fontSize: SIZE.smallSize - 1, fontWeight: '700', color: PALETTE.marca, textDecorationLine: 'underline' }}>
          {condiciones}
        </Text>
      )}
    </View>
  );
}
