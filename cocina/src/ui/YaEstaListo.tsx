import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { diaTexto } from '@/api/apartados';
import { useListo } from '@/api/hooks';
import { POR_ENTREGAR, avisoDeListo, marcaDe, type Orden } from '@/lib/apartados';
import { useAhora } from '@/lib/useAhora';
import { clockOf } from '@/lib/ventana';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { Accion } from '@/ui/TarjetaOrden';
import { Text } from '@/ui/Texto';

// ============================================================================
// *YA ESTÁ LISTO* ON AN ORDER (card wera-mx/pendientes#145, `0155`): on its card and on the order opened. Who reserved it is told
// once, a minute later; within that minute *Deshacer* takes it back and nobody was told.
// ⚠️ NOTHING IS DRAWN WHILE WERA HAS IT OFF, and only on an order of today still to hand over.
// ⚠️ Handing over never waits for it: a kitchen that does not tap it works as before.
// ============================================================================

const CADA_MS = 5_000;

export function YaEstaListo({ orden, kitchenId, conQuien = false }: { orden: Orden; kitchenId: string; conQuien?: boolean }) {
  const ahora = useAhora(CADA_MS);
  const toca = POR_ENTREGAR.includes(marcaDe(orden, ahora)) && orden.estado === 'apartado' && orden.dia <= diaTexto(ahora);
  const { seOfrece, listo, marcar, ocupado } = useListo(kitchenId, orden.id, toca);
  const [falla, setFalla] = useState<Parameters<typeof avisoDeListo>[0]>(null);
  if (!toca || !seOfrece) return null;

  async function decir(si: boolean) {
    setFalla(null);
    const r = await marcar(si);
    if ('falla' in r) setFalla({ alMarcar: si, porque: r.falla });
    else if (!si && r.listo !== null) setFalla({ alMarcar: false, porque: 'yaSalio' });
  }

  const seDeshace = listo !== null && ahora.getTime() < listo.deshacerHasta.getTime();
  const aviso = avisoDeListo(falla, listo !== null, seDeshace);
  return (
    <View style={{ gap: 6 }}>
      {listo === null ? (
        <Accion label={ES.apartados.listo.ya} tipo="bien" ocupado={ocupado} onPress={() => void decir(true)} />
      ) : (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: SIZE.rowGap, minHeight: seDeshace ? SIZE.tapTarget : 0 }}>
          <Text style={{ flexShrink: 1, fontSize: SIZE.smallSize, lineHeight: 18, fontWeight: '700', color: PALETTE.accion }}>
            {seDeshace ? ES.apartados.listo.aviso : ES.apartados.listo.desde(clockOf(listo.desde), conQuien ? listo.quien : null)}
          </Text>
          {seDeshace && (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={ES.apartados.listo.deshacerAyuda}
              disabled={ocupado}
              onPress={() => void decir(false)}
              style={({ pressed }) => ({ minHeight: SIZE.tapTarget, justifyContent: 'center', paddingHorizontal: SIZE.rowGap, opacity: pressed || ocupado ? 0.6 : 1 })}
            >
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.accion }}>{ES.apartados.listo.deshacer}</Text>
            </Pressable>
          )}
        </View>
      )}
      {aviso !== null && (
        <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.error }}>
          {aviso === 'yaSalio' ? ES.apartados.listo.yaSalio : ES.apartados.fallas[aviso]}
        </Text>
      )}
    </View>
  );
}
