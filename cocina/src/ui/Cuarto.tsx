import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Keyboard, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { PALETTE, SIZE } from '@/theme/palette';
import { alPie } from '@/lib/teclado';
import { useAncha } from '@/theme/useAncha';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { CAJA_ANCHO, EL_RESTO } from '@/theme/ventanaAncha';
import { Formulario } from '@/ui/Formulario';

// ============================================================================
// A ROOM WITH A LIST AND SOMETHING OPEN FROM IT: side by side in a wide window (`@/ui/DosLados`'s two sides),
// and on a phone one at a time. Card wera-mx/pendientes#218.
//
// ⚠️ WHAT IS OPEN KEEPS ITS PLACE IN THE TREE EITHER WAY: a tablet turned halfway through a charge keeps the
// amount she typed. So the two shapes are one return here, never two in each room, and `paso` says by itself
// how it is framed (`@/ui/Paso`'s `Marco`). NO CHECK CAN SEE THAT ON A SCREEN (ADR-035 §2.11): turn one.
// ============================================================================

export function Cuarto({
  banda,
  lista,
  sobre = null,
  paso,
  sinPaso = null,
  angosto,
  children,
}: {
  /** The room's header, over both sides. On a phone `angosto` and `paso` bring their own. */
  banda: ReactNode;
  lista: ReactNode;
  /** Beside the list, over what is open: the room's own button. */
  sobre?: ReactNode;
  /** What is open, already framed for the window it is in; `null` for nothing. */
  paso: ReactNode;
  /** Beside the list while nothing is open. */
  sinPaso?: ReactNode;
  /** The phone's screen while nothing is open. */
  angosto: ReactNode;
  /** Sheets, over all of it. */
  children?: ReactNode;
}) {
  const ancha = useAncha();
  const { bottom } = useSafeAreaInsets();
  const abierto = paso !== null;
  // The box she was typing in is drawn anew when the window changes shape: the keyboard would stay up for none.
  const era = useRef(ancha);
  useEffect(() => {
    if (era.current !== ancha) Keyboard.dismiss();
    era.current = ancha;
  }, [ancha]);
  // ⚠️ Beside a list the button stands at the window's foot, and a tablet's keyboard covers it: it goes up with it.
  const cuarto = useRef<View>(null);
  const grande = useLetraGrande();
  const [tapa, setTapa] = useState(0);
  useEffect(() => {
    const sube = Keyboard.addListener('keyboardDidShow', (e) => cuarto.current?.measureInWindow((_x, y, _w, alto) => setTapa(alPie(y, alto, e.endCoordinates.screenY))));
    const baja = Keyboard.addListener('keyboardDidHide', () => setTapa(0));
    return () => {
      sube.remove();
      baja.remove();
    };
  }, []);
  const libre = Math.max(bottom + SIZE.rowGap, SIZE.space * 1.5);
  return (
    <View ref={cuarto} collapsable={false} style={{ flex: 1, backgroundColor: PALETTE.fondo, gap: ancha ? SIZE.space * 1.5 : 0 }}>
      {ancha ? banda : null}
      <View style={ancha ? { flex: 1, flexDirection: 'row', gap: SIZE.space * 1.5, paddingHorizontal: SIZE.space * 1.5 } : { flex: 1 }}>
        {ancha ? (
          <Formulario key="lista" style={EL_RESTO} contentContainerStyle={{ gap: SIZE.space * 1.25, paddingBottom: bottom + SIZE.space * 3 }}>
            {lista}
          </Formulario>
        ) : abierto ? null : (
          angosto
        )}
        <View
          key="paso"
          style={
            ancha
              ? { width: CAJA_ANCHO, flexShrink: 0, gap: SIZE.space, paddingBottom: tapa > 0 && !grande ? Math.max(libre, tapa + SIZE.rowGap) : libre }
              : abierto
                ? { flex: 1 }
                : { display: 'none' }
          }
        >
          {ancha ? sobre : null}
          {paso}
          {ancha && !abierto ? sinPaso : null}
        </View>
      </View>
      {children}
    </View>
  );
}
