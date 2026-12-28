import { Pressable, View } from 'react-native';

import type { Grupo as Lista, Platillos } from '@/api/platillos';
import { opcionesTexto, reglaTexto, type Clase } from '@/lib/opciones';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { useLetraGrande } from '@/theme/useLetraGrande';
import { Casilla } from '@/ui/Casilla';
import { Grupo } from '@/ui/Grupo';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT A NEIGHBOUR CHOOSES WITH THIS DISH, inside *Más*: every list she has written, one tap each to
// use it here, *Cambiar* to open it, and the two ways to write a new one. Card 130 of the board.
// ============================================================================

export function SusOpciones({
  menu,
  puestas,
  busy,
  onPoner,
  onAbrir,
}: {
  menu: Platillos;
  puestas: readonly string[];
  busy: boolean;
  onPoner: (id: string, puesta: boolean) => void;
  onAbrir: (abre: Lista | Clase) => void;
}) {
  const grande = useLetraGrande();
  const nota = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
  const enlace = { fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion } as const;
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada }}>{ES.opciones.titulo}</Text>
      {menu.grupos.length === 0 ? (
        <Text style={nota}>{ES.opciones.detalle}</Text>
      ) : (
        <Grupo sinIconos>
          {menu.grupos.map((g) => {
            const on = puestas.includes(g.id);
            return (
              <View key={g.id} style={{ flexDirection: grande ? 'column' : 'row', alignItems: grande ? 'stretch' : 'center', gap: SIZE.rowGap, paddingHorizontal: SIZE.space, paddingVertical: SIZE.rowGap / 2 }}>
                <View style={{ flex: grande ? undefined : 1 }}>
                  <Casilla ticked={on} label={`${g.nombre}. ${reglaTexto(g)}. ${opcionesTexto(g)}`} disabled={busy} onToggle={() => onPoner(g.id, !on)}>
                    <View style={{ flex: 1, gap: 2, paddingVertical: SIZE.rowGap / 2 }}>
                      <Text style={{ fontSize: SIZE.bodySize - 1, fontWeight: '600', color: PALETTE.tinta }}>{g.nombre}</Text>
                      <Text numberOfLines={2} style={nota}>
                        {opcionesTexto(g)}
                      </Text>
                    </View>
                  </Casilla>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={ES.opciones.cambiarAyuda(g.nombre)}
                  disabled={busy}
                  onPress={() => onAbrir(g)}
                  style={{ minHeight: SIZE.tapTarget, justifyContent: 'center', paddingLeft: SIZE.rowGap, alignSelf: grande ? 'flex-end' : undefined }}
                >
                  <Text style={{ ...enlace, fontSize: SIZE.smallSize }}>{ES.opciones.cambiarla}</Text>
                </Pressable>
              </View>
            );
          })}
        </Grupo>
      )}
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', columnGap: SIZE.space * 1.5 }}>
        {(['elegir', 'extras'] as const).map((clase) => (
          <Pressable key={clase} accessibilityRole="button" disabled={busy} onPress={() => onAbrir(clase)} style={{ maxWidth: '100%', minHeight: SIZE.tapTarget, justifyContent: 'center' }}>
            <Text style={enlace}>{ES.opciones.crear[clase]}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}
