import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { Text } from '@/ui/Texto';
import type { MenuDePlatillos } from '@/vecinos/dishes';
import { gruposDe, primerosDe, seccionesDe } from '@/vecinos/platillos';
import { VECINOS as ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { FilaDelMenu } from '@/vecinos/ui/FilaDelMenu';

// ============================================================================
// ⚠️ ITACATE'S `itacate/src/ui/SeccionPlatillos.tsx`, COPIED (card 132 of the board) — its header says what this is and why.
// `test/vecinos.test.ts` holds this file to it: a change is made there and copied here in the same PR.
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
