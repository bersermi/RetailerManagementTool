import { useRef, type ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useTapaElTeclado } from '@/lib/useTapaElTeclado';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { esTableta } from '@/theme/ventanaAncha';
import { Formulario } from '@/ui/Formulario';

// ============================================================================
// A PHONE'S SCREEN WITH ITS HEADER ABOVE AND ITS BUTTON BELOW, both in sight while the middle scrolls:
// *Menú* and one dish. ⚠️ WITH VERY LARGE LETTERS THE THREE SCROLL TOGETHER: standing still, the header and
// the button left her one field's room (seen on an iPhone at its largest, card 129).
// NO CHECK CAN SEE THIS (ADR-035 §2.11).
// ============================================================================

export function PantallaConPie({
  banda,
  pie,
  gap,
  pieFijo = false,
  bajoLaCaja,
  children,
}: {
  banda: ReactNode;
  pie: ReactNode;
  gap: number;
  /** Its button stays in sight even then: only where it is one, and she needs it from anywhere on the list. */
  pieFijo?: boolean;
  /** `@/ui/Formulario`'s. */
  bajoLaCaja?: number;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const grande = useLetraGrande();
  // ⚠️ On a tablet held upright its keyboard leaves room for the button over it. On a phone it does not: closing it shows the button.
  const pantalla = useRef<View>(null);
  const tapa = useTapaElTeclado(pantalla);
  const { width, height } = useWindowDimensions();
  const sube = esTableta(width, height) ? tapa : 0;
  const lado = SIZE.space * 2;
  if (grande) {
    return (
      // The strip under the clock stays the header's colour, whatever has scrolled past.
      <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: PALETTE.banda }}>
        <Formulario bajoLaCaja={bajoLaCaja} style={{ flex: 1, backgroundColor: PALETTE.fondo }} contentContainerStyle={{ paddingHorizontal: lado, paddingBottom: insets.bottom + lado, gap }}>
          {/* Out of the form's margins and of the clock's room, which the header leaves by itself. */}
          <View style={{ marginHorizontal: -lado, marginTop: -insets.top }}>{banda}</View>
          {children}
          {pie !== null && !pieFijo && <View style={{ gap: SIZE.rowGap }}>{pie}</View>}
        </Formulario>
        {pie !== null && pieFijo && <View style={{ padding: SIZE.space, paddingBottom: insets.bottom + SIZE.space, borderTopWidth: 1, borderTopColor: PALETTE.linea, backgroundColor: PALETTE.fondo }}>{pie}</View>}
      </View>
    );
  }
  return (
    <View ref={pantalla} collapsable={false} style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      {banda}
      <Formulario bajoLaCaja={bajoLaCaja} contentContainerStyle={{ padding: lado, gap }}>{children}</Formulario>
      {pie !== null && (
        <View
          style={{
            gap: SIZE.rowGap,
            paddingHorizontal: lado,
            paddingTop: SIZE.space,
            paddingBottom: Math.max(insets.bottom, sube) + SIZE.space,
            borderTopWidth: 1,
            borderTopColor: PALETTE.linea,
          }}
        >
          {pie}
        </View>
      )}
    </View>
  );
}
