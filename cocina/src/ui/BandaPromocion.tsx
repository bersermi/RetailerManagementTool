import type { NombreIcono } from '@/marca/glifos';
import { Icono } from '@/ui/Icono';
import { Pressable, View } from 'react-native';

import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

// ============================================================================
// A PROMOTION'S BAND AND ITS MARK — AS HER PAGE IN ITACATE WILL SHOW THEM (the family-shell page's `promoBand`
// and `.ptag`, round 3; calls 23–25). Plan task `10.9g-ii`: *Así la verán en tu página* on *Nueva promoción*,
// filling in as she types, and *Tu promoción*. ⚠️ TERRACOTTA, NEVER THE ACTION'S COLOUR (the drawing: *"Promotions
// use the brand's terracotta, never the action colour"*) — the mark on the terracotta, the band on its tint.
// ⚠️ WRITTEN TO BE COPIED: Itacate draws the band on a kitchen's page and the mark on an offer by `10.9g-iii`, and
// a copy held to this file code for code (Itacate's `test/gemelos.test.ts` holds its copies of Wera Cocina's) — so
// it takes every word and its picture from its caller and imports nothing but the palette and the title's letter.
// NO CHECK CAN SEE IT (ADR-035 §2.11): the phone is its instrument.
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
