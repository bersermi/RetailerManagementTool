// ============================================================================
// THE FRAME OF A WIDE WINDOW: the menu at the left and the screen in a column beside it.
// The rule is `@/theme/ventanaAncha`'s and the rows are `@/navigation/menu`'s; this draws them.
//
// ⚠️ THE SCREEN KEEPS ITS PLACE IN THE TREE whether the menu is drawn or not, so making the
// window narrower never unmounts what she was typing.
// ============================================================================

import '@/lib/lectores.web';

import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useRef, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';

import type { EstadoMostrador } from '@/api/computadoras';
import { useApartados, useKitchen, useLleva, useMembership, useMiMostrador, usePlatillos, usePoderes, useServicios } from '@/api/hooks';
import { NADA_LLEVA } from '@/api/poderes';
import type { Kitchen } from '@/api/kitchen';
import { useAuth } from '@/auth/AuthProvider';
import { groupOf } from '@/auth/guard';
import { ordenesDe, porCalificar } from '@/lib/apartados';
import { adoptarCola, useCola } from '@/lib/cola';
import { queued } from '@/lib/connectivityMonitor';
import { usaPlatillos } from '@/lib/platillos';
import { clockOf } from '@/lib/ventana';
import { useAhora } from '@/lib/useAhora';
import { useInstalar } from '@/lib/instalar.web';
import { useDetenida } from '@/lib/useDetenida';
import { AL_PIE, esPestana, estaEn, menuDe, sinMenu, type FilaDeMenu } from '@/navigation/menu';
import { ES } from '@/strings';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { MENU_ANCHO, PARA_CLIENTES, columnaDe } from '@/theme/ventanaAncha';
import { Detenida } from '@/ui/Detenida';
import { Icono } from '@/ui/Icono';
import { Trazo } from '@/ui/Mostrador';
import { Cuenta } from '@/ui/Segmento';
import { Text } from '@/ui/Texto';

const VACA = require('@/marca/vaca-crema.png') as number;

export function Marco({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const membership = useMembership();
  const group = groupOf(useSegments());
  const ruta = usePathname();
  const kitchen = useKitchen();
  const ancha = useAncha();
  const adentro = ancha && session !== null && membership === 'member' && group === 'cocina';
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
      <View ref={debajo} style={{ flex: 1, flexDirection: 'row', backgroundColor: PALETTE.fondo }}>
        {adentro && kitchen !== null && !sinMenu(ruta) ? <Menu kitchen={kitchen} ruta={ruta} mostrador={esMostrador ? { estado: mostrador } : null} /> : null}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: adentro ? columnaDe(ruta) : undefined }}>{children}</View>
        </View>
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

function Menu({ kitchen, ruta, mostrador }: { kitchen: Kitchen; ruta: string; mostrador: { readonly estado: EstadoMostrador | null } | null }) {
  const lleva = useLleva(kitchen.id) ?? NADA_LLEVA;
  const poderes = usePoderes(kitchen.id);
  const servicios = useServicios(kitchen.id).data;
  const conPlatillos = usaPlatillos(usePlatillos(kitchen.id).data);
  // ⚠️ THE TAB'S OWN COUNT, from the query the tabs' layout keeps on time: nothing more is asked.
  const apartados = useApartados(kitchen.id).data;
  const ahora = useAhora(60_000);
  const espera = apartados === undefined ? 0 : porCalificar(ordenesDe(apartados.reservas, apartados.vecinos, ahora), ahora);
  return (
    <View
      accessibilityRole="menu"
      style={{ width: MENU_ANCHO, backgroundColor: PALETTE.superficie, borderRightWidth: 1, borderRightColor: PALETTE.linea }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space, padding: SIZE.space }}>
        <Image source={VACA} tintColor={PALETTE.marca} resizeMode="contain" style={{ width: SIZE.iconSize * 1.4, height: SIZE.iconSize * 1.4 }} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ fontSize: SIZE.bodySize + 1, ...TITULO, color: PALETTE.tinta }}>
            {ES.nombre}
          </Text>
          <Text numberOfLines={1} style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.marca }}>
            {kitchen.displayName}
          </Text>
        </View>
      </View>
      <ScrollView style={{ flex: 1 }}>
        {menuDe(lleva, servicios, conPlatillos, poderes).map((fila) => (
          <Renglon key={fila.clave} fila={fila} ruta={ruta} cuenta={fila.clave === 'apartados' ? espera : 0} />
        ))}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: PALETTE.linea, paddingVertical: SIZE.rowGap / 2 }}>
        <Instalar />
        {mostrador === null ? <Renglon fila={AL_PIE} ruta={ruta} cuenta={0} /> : <PieMostrador estado={mostrador.estado} />}
      </View>
    </View>
  );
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

function Renglon({ fila, ruta, cuenta }: { fila: FilaDeMenu; ruta: string; cuenta: number }) {
  const en = estaEn(fila, ruta);
  // ⚠️ FROM A TAB A ROOM OPENS OVER THE TABS; from a room the next one takes its place, so
  // *Volver* always lands on the tab she was on and the browser never piles rooms up.
  const abrir = () => {
    if (ruta === fila.ruta) return;
    if (esPestana(ruta)) router.navigate(fila.ruta);
    else router.dismissTo(fila.ruta);
  };
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityLabel={cuenta > 0 ? `${fila.label}, ${ES.apartados.cuentaAyuda(cuenta)}` : fila.label}
      accessibilityState={{ selected: en }}
      onPress={abrir}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: SIZE.space,
        minHeight: 44,
        paddingHorizontal: SIZE.space,
        backgroundColor: en ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      <Icono name={fila.icono} size={SIZE.iconSize - 2} color={en ? PALETTE.accion : PALETTE.tintaApagada} />
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <Text numberOfLines={1} style={{ fontSize: SIZE.bodySize, fontWeight: en ? '700' : '500', color: en ? PALETTE.accion : PALETTE.tinta }}>
          {fila.label}
        </Text>
        {en ? <Trazo on color={PALETTE.accion} /> : null}
      </View>
      {cuenta > 0 ? <Cuenta n={cuenta} /> : null}
    </Pressable>
  );
}
