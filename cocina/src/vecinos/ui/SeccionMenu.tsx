import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/ui/Texto';
import { aLaVista, actualizadoTexto, precioDeMenu, type SeccionDeMenu } from '@/vecinos/menu';
import { VECINOS as ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';

// ============================================================================
// ⚠️ ITACATE'S `itacate/src/ui/SeccionMenu.tsx`, COPIED — held to it by `test/vecinos.test.ts`.
// *MENÚ* ON A KITCHEN'S PAGE. Card 75 of the board, on `0111`: after *Hoy*, what she wrote read by
// `@/vecinos/menu` — her first sections, *Ver todo el menú*, and the day she last saved it, since a
// menu nobody keeps shows old prices. ⚠️ IT IS TO READ: nothing on it is tapped, and it says that
// nothing is reserved from here — what can be is under *Hoy*.
//
// ⚠️ IT READS NOTHING: the route hands it the menu, as it hands *Seguir* and her card. Drawn
// here in *Ver como la ven* and under the box she writes it in.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

export function SeccionMenu({ menu, dia, ahora }: { menu: readonly SeccionDeMenu[]; dia: string | null; ahora: Date }) {
  const [todo, setTodo] = useState(false);
  const { secciones, hayMas } = aLaVista(menu);
  const visibles = todo ? menu : secciones;

  return (
    <View>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.pagina.menu}
      </Text>
      <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.pagina.menuParaLeer}</Text>
      <View
        style={{
          marginTop: SIZE.rowGap,
          padding: SIZE.space,
          gap: SIZE.space,
          borderRadius: ESQUINA.hoja,
          backgroundColor: PALETTE.superficie,
        }}
      >
        {visibles.map((seccion, i) => (
          <View key={i} style={{ gap: SIZE.rowGap }}>
            {seccion.titulo !== null && (
              <Text accessibilityRole="header" style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>
                {seccion.titulo}
              </Text>
            )}
            {seccion.renglones.map((renglon, j) => (
              <View key={j} accessible style={{ flexDirection: 'row', alignItems: 'flex-start', gap: SIZE.space }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tinta }}>{renglon.nombre}</Text>
                  {renglon.descripcion !== null && (
                    <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{renglon.descripcion}</Text>
                  )}
                </View>
                {renglon.precio !== null && (
                  <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{precioDeMenu(renglon.precio)}</Text>
                )}
              </View>
            ))}
          </View>
        ))}
        {hayMas && (
          <Pressable
            accessibilityRole="button"
            onPress={() => setTodo((antes) => !antes)}
            hitSlop={SIZE.rowGap}
            style={{ alignSelf: 'flex-start', minHeight: SIZE.tapTarget, justifyContent: 'center' }}
          >
            <Text style={{ fontSize: SIZE.smallSize, fontWeight: '700', color: PALETTE.marca }}>
              {todo ? ES.pagina.menuVerMenos : ES.pagina.menuVerTodo}
            </Text>
          </Pressable>
        )}
        {dia !== null && <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{actualizadoTexto(dia, ahora)}</Text>}
      </View>
    </View>
  );
}
