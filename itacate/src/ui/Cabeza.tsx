import type { ReactNode } from 'react';
import { Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';

// ============================================================================
// A TAB'S HEAD — ITS NAME IN ARCHIVO (NUNITO UNTIL `11.7-i`), A LINE OF STATE UNDER IT, AND AT MOST ONE THING
// AT ITS RIGHT. Plan task `10.5-v-b`, the family-shell page's head (`.hd`): on the
// screen's own cream, with no *Volver* — a tab is never closed. A screen pushed over
// the tabs keeps `@/ui/Banda`, with its *Volver*.
//
// ⚠️ STATE FIRST, BEFORE ANYTHING TAPPABLE (ADR-035 §2.8): the line under the name says
// where she stands — where the list is measured from, whose account this is — and the
// screen's actions come after it. ⚠️ On *Cerca* it is the head of the sheet that slides
// over the map (`10.5-iv-b-i`, the owner's C) — `enHoja`: under the sheet's handle, so
// with no room for the phone's clock above it.
//
// ⚠️ `11.7-i`: THE NAME MAY TAKE TWO LINES. Archivo is wider than Nunito, and at the
// iPhone's largest text it cut *Cerca de ti* to *Cerca d…* while held to one (found on
// `11.5-ii`'s screens; the design system: *titles may take two lines*). ⚠️ And what is
// at its right goes UNDER it when that would leave the name under half the line: beside *Ordenar: Ahora* at the
// phone's largest letters the name kept one narrow column and read *Ce.*
// ============================================================================

export function Cabeza({
  titulo,
  derecha = null,
  enHoja = false,
  children = null,
}: {
  titulo: string;
  derecha?: ReactNode;
  enHoja?: boolean;
  children?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View
      style={{
        backgroundColor: PALETTE.fondo,
        paddingTop: enHoja ? SIZE.rowGap / 2 : insets.top + SIZE.space,
        paddingBottom: SIZE.space,
        paddingHorizontal: SIZE.space * 1.5,
        gap: SIZE.rowGap / 2,
      }}
    >
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', alignContent: 'center', gap: SIZE.rowGap, minHeight: 36 }}>
        <Text
          accessibilityRole="header"
          numberOfLines={2}
          style={{ flexGrow: 1, flexShrink: 1, minWidth: '50%', ...letraTitulo(SIZE), color: PALETTE.tinta }}
        >
          {titulo}
        </Text>
        {derecha}
      </View>
      {children}
    </View>
  );
}
