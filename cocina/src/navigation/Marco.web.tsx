// ============================================================================
// THE COMPUTER'S FRAME: `@/navigation/MarcoAncho`, and what only a page needs around it — its one
// window at a time, no internet, the question before it closes, and the row that installs it.
// ============================================================================

import '@/lib/lectores.web';

import { usePathname, useSegments } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import type { EstadoMostrador } from '@/api/computadoras';
import { useKitchen, useMiMostrador } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { groupOf } from '@/auth/guard';
import { adoptarCola, useCola } from '@/lib/cola';
import { queued } from '@/lib/connectivityMonitor';
import { useInstalar } from '@/lib/instalar.web';
import { useDetenida } from '@/lib/useDetenida';
import { clockOf } from '@/lib/ventana';
import { MarcoAncho } from '@/navigation/MarcoAncho';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { PARA_CLIENTES } from '@/theme/ventanaAncha';
import { Detenida } from '@/ui/Detenida';
import { Text } from '@/ui/Texto';

export function Marco({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const kitchen = useKitchen();
  const group = groupOf(useSegments());
  const ruta = usePathname();
  const detencion = useDetenida();
  const detenida = detencion !== null && detencion !== undefined && group === 'cocina' && ruta !== PARA_CLIENTES;
  const esMostrador = session?.user.is_anonymous === true;
  const mostrador = useMiMostrador().estado;
  // ⚠️ Only once this window holds the queue and has read it: written sooner, it would erase it.
  const conCola = detencion !== undefined && detencion !== 'otra-ventana';
  const persona = session?.user.id ?? null;
  const cocina = kitchen?.id ?? null;
  useEffect(() => {
    if (!esMostrador || !conCola || persona === null || cocina === null) return;
    adoptarCola(persona, cocina);
    queued();
  }, [esMostrador, conCola, persona, cocina]);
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
        <MarcoAncho alPie={<Instalar />} enVezDeMiCocina={esMostrador ? <PieMostrador estado={mostrador} /> : null}>
          {children}
        </MarcoAncho>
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

/** At the foot of the counter's computer: what it is, who opened it, and under whose name it hands over. */
function PieMostrador({ estado }: { estado: EstadoMostrador | null }) {
  const chico = { fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ paddingHorizontal: SIZE.space, paddingVertical: SIZE.rowGap, gap: SIZE.rowGap / 4 }}>
      <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.mostrador.nombre}</Text>
      {estado?.estado === 'abierta' ? <Text style={chico}>{ES.mostrador.abrio(estado.quien, clockOf(new Date(estado.desde)))}</Text> : null}
      <Text style={chico}>{ES.mostrador.aNombre}</Text>
    </View>
  );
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
