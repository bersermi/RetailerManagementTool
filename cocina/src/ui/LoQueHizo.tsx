import { router } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';

import { useHistorial } from '@/api/hooks';
import type { Miembro } from '@/api/personas';
import { diasDe } from '@/lib/historial';
import { useAhora } from '@/lib/useAhora';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraEncabezado } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { LineaDeHistorial } from '@/ui/LineaDeHistorial';
import { Enlace } from '@/ui/Paso';
import { Text } from '@/ui/Texto';

// ============================================================================
// WHAT ONE OF HER TEAM DID THESE SEVEN DAYS, under the list in a wide window (*Tu equipo*): the latest of *Quién hizo qué*, which one tap opens
// with that person chosen. ⚠️ Drawn for whoever has that door (`tieneHistorial`), and the database refuses anybody else.
// ============================================================================

const CUANTOS = 5;

export function LoQueHizo({ kitchenId, persona }: { kitchenId: string; persona: Pick<Miembro, 'id' | 'nombre'> }) {
  const ahora = useAhora(60_000);
  const lectura = useHistorial(kitchenId, { activa: true, ...diasDe('semana', ahora), lugar: null, persona: persona.id });
  const hechos = lectura.data?.pages.flatMap((p) => p.hechos);
  const quieto = { fontSize: SIZE.bodySize - 1, lineHeight: 20, color: PALETTE.tintaApagada } as const;
  const sinLeer = hechos === undefined && (lectura.isError || lectura.fetchStatus === 'paused');
  return (
    <View style={{ gap: SIZE.rowGap }}>
      <Text accessibilityRole="header" style={{ ...letraEncabezado(SIZE), color: PALETTE.tinta }}>
        {ES.historial.loQueHizo(persona.nombre)}
      </Text>
      {sinLeer ? (
        <>
          <Text accessibilityRole="alert" style={{ ...quieto, color: PALETTE.tinta }}>
            {ES.historial.sinLeer}
          </Text>
          <Enlace texto={ES.cocina.otraVez} onPress={() => void lectura.refetch()} />
        </>
      ) : hechos === undefined ? (
        <ActivityIndicator accessibilityLabel={ES.historial.leyendo} color={PALETTE.accion} />
      ) : hechos.length === 0 ? (
        <Text style={quieto}>{ES.historial.nadaSuyo}</Text>
      ) : (
        <View style={{ borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie }}>
          {hechos.slice(0, CUANTOS).map((h, i) => (
            <LineaDeHistorial key={`${h.que}:${h.id}`} hecho={h} primera={i === 0} varias={false} deUna={ahora} />
          ))}
        </View>
      )}
      <Enlace texto={ES.historial.verTodoLoSuyo} onPress={() => router.push({ pathname: '/quien-hizo-que', params: { persona: persona.id } })} />
    </View>
  );
}
