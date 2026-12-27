import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';

import type { MenuDePlatillos } from '@/api/platillos';
import { gruposDe, primerosDe, seccionesDe } from '@/lib/platillos';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { FilaDelMenu } from '@/ui/FilaDelMenu';

// ============================================================================
// *MENÚ* ON A KITCHEN'S PAGE, WHEN SHE HAS HER DISHES WRITTEN ONE BY ONE. Card 132 of the board: her first
// dishes where `@/ui/SeccionMenu` draws the text of a kitchen without them, and *Ver todo el menú*, which opens
// the whole of it with its search (`@/ui/MenuCompleto`).
//
// ⚠️ IT READS NOTHING: the route hands it the menu. Wera Cocina draws this same part in *Ver como la ven*
// (`cocina/src/vecinos/ui/SeccionPlatillos.tsx`). NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

export function SeccionPlatillos({ cocinaId, menu, onVerTodo }: { cocinaId: string; menu: MenuDePlatillos; onVerTodo: () => void }) {
  const [abierto, setAbierto] = useState<string | null>(null);
  const { secciones, hayMas } = primerosDe(seccionesDe(menu));

  return (
    <View>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.pagina.menu}
      </Text>
      <Text style={{ fontSize: SIZE.smallSize, lineHeight: 19, color: PALETTE.tintaApagada }}>{ES.pagina.menuParaLeer}</Text>
      <View style={{ marginTop: SIZE.rowGap, padding: SIZE.space, paddingVertical: SIZE.rowGap / 2, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
        {secciones.map((seccion, i) => (
          <View key={seccion.id} style={{ paddingTop: seccion.titulo === null ? 0 : SIZE.space, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: PALETTE.linea }}>
            {seccion.titulo !== null && (
              <Text accessibilityRole="header" style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.marca }}>
                {seccion.titulo}
              </Text>
            )}
            {seccion.platillos.map((platillo, j) => (
              <FilaDelMenu
                key={platillo.id}
                cocinaId={cocinaId}
                platillo={platillo}
                grupos={gruposDe(menu, platillo)}
                abierto={abierto === platillo.id}
                onAlternar={() => setAbierto((antes) => (antes === platillo.id ? null : platillo.id))}
                primero={j === 0}
              />
            ))}
          </View>
        ))}
        {hayMas && (
          <Pressable
            accessibilityRole="button"
            onPress={onVerTodo}
            style={({ pressed }) => ({
              minHeight: SIZE.tapTarget,
              justifyContent: 'center',
              borderTopWidth: 1,
              borderTopColor: PALETTE.linea,
              opacity: pressed ? 0.7 : 1,
            })}
          >
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.marca }}>{ES.pagina.menuVerTodos(menu.platillos.length)}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
