// ============================================================================
// THE COMPUTER'S FRAME: `@/navigation/MarcoAncho`, and what only a page needs around it — its one
// window at a time, no internet, the question before it closes, and the row that installs it.
// ============================================================================

import '@/lib/lectores.web';

import { usePathname, useSegments } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { groupOf } from '@/auth/guard';
import { useCola } from '@/lib/cola';
import { useInstalar } from '@/lib/instalar.web';
import { useDetenida } from '@/lib/useDetenida';
import { useMostrador } from '@/lib/useMostrador';
import { MarcoAncho } from '@/navigation/MarcoAncho';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { PARA_CLIENTES } from '@/theme/ventanaAncha';
import { Detenida } from '@/ui/Detenida';
import { PieDelMostrador } from '@/ui/PieDelMostrador';
import { ConQuien } from '@/ui/QuienEres';
import { Text } from '@/ui/Texto';

export function Marco({ children }: { children: ReactNode }) {
  const group = groupOf(useSegments());
  const ruta = usePathname();
  const detencion = useDetenida();
  const detenida = detencion !== null && detencion !== undefined && group === 'cocina' && ruta !== PARA_CLIENTES;
  const conCola = detencion !== undefined && detencion !== 'otra-ventana';
  const mostrador = useMostrador(conCola);
  const debajo = useRef<View>(null);
  useEffect(() => {
    (debajo.current as unknown as HTMLElement | null)?.toggleAttribute('inert', detenida);
  }, [detenida, detencion]);
  usePreguntarAlCerrar();
  // Her queue is read before anything can be marked: a mark made sooner would be written over.
  if (detencion === undefined) return null;
  return (
    <View style={{ flex: 1 }}>
      <View ref={debajo} style={{ flex: 1 }}>
        <ConQuien lista={conCola}>
          <MarcoAncho alPie={<Instalar />} enVezDeMiCocina={mostrador === null ? null : <PieDelMostrador estado={mostrador.estado} />}>
            {children}
          </MarcoAncho>
        </ConQuien>
      </View>
      {detenida ? <Detenida por={detencion} /> : null}
    </View>
  );
}

/** A window that still holds something unsent asks before it closes. */
function usePreguntarAlCerrar() {
  const faltan = useCola().envios.length;
  useEffect(() => {
    if (faltan === 0) return undefined;
    const preguntar = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', preguntar);
    return () => window.removeEventListener('beforeunload', preguntar);
  }, [faltan]);
}

function Instalar() {
  const instalar = useInstalar();
  if (instalar === null) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={instalar}
      style={{ justifyContent: 'center', minHeight: 44, paddingHorizontal: SIZE.space }}
    >
      <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.accion }}>{ES.computadora.instalar}</Text>
    </Pressable>
  );
}
