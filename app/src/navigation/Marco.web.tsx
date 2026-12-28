// ============================================================================
// THE FRAME OF A WIDE WINDOW: the menu at the left and the screen in a column beside it.
// The rule is `@/theme/ventana`'s and the rows are `@/navigation/menu`'s; this draws them.
//
// ⚠️ THE SCREEN KEEPS ITS PLACE IN THE TREE whether the menu is drawn or not, so making the
// window narrower never unmounts what she was typing.
// ============================================================================

import '@/lib/lectores.web';

import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Image, Pressable, ScrollView, View } from 'react-native';

import { openerOf, type CounterState } from '@/api/counter';
import { useMembership, useMyCounter, useMyRole, useWorkspace } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { groupOf } from '@/auth/guard';
import { formatMoment } from '@/format/date';
import { queued } from '@/lib/connectivityMonitor';
import { useInstalar } from '@/lib/instalar.web';
import { adoptar, cargar, porEnviar, setPersona } from '@/lib/outboxDb.web';
import { AL_PIE, esPestana, estaEn, menuDe, sinMenu, type FilaDeMenu } from '@/navigation/menu';
import { currentTabGuard } from '@/navigation/salida';
import { Detenida, useDetenida } from '@/offline/Detenida';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { letraEncabezado } from '@/theme/letra';
import { OBJETOS } from '@/theme/mostrador';
import { PALETTE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { MENU_ANCHO, columnaDe, columnaSinMenu } from '@/theme/ventana';
import { Icono } from '@/ui/Icono';
import { Texto as Text } from '@/ui/Texto';

const VACA = require('@/marca/vaca-oxido.png') as number;
const TRAZO = require('@/marca/mostrador/trazo-pestana.png') as number;

export function Marco({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const membership = useMembership();
  const group = groupOf(useSegments());
  const pathname = usePathname();
  const ancha = useAncha();
  const adentro = session !== null && membership === 'member' && group !== 'auth' && group !== 'onboarding';
  const conMenu = ancha && adentro && !sinMenu(pathname);
  const columna = !ancha ? null : adentro ? columnaDe(pathname) : columnaSinMenu(pathname);
  const workspace = useWorkspace();
  const mostrador = useMyCounter().state;
  const esMostrador = session?.user.is_anonymous === true;
  const lista = useCola(session?.user.id ?? null, esMostrador, membership === 'member' ? workspace?.id ?? null : null);
  const detencion = useDetenida();
  const detenida = detencion !== null && adentro;
  const debajo = useRef<View>(null);
  useEffect(() => {
    (debajo.current as unknown as HTMLElement | null)?.toggleAttribute('inert', detenida);
  }, [detenida, lista]);
  if (!lista) return null;
  return (
    <View style={{ flex: 1 }}>
      <View ref={debajo} style={{ flex: 1, flexDirection: 'row', backgroundColor: PALETTE.fondo }}>
        {conMenu ? <Menu pathname={pathname} esMostrador={esMostrador} mostrador={mostrador} /> : null}
        <View style={{ flex: 1, alignItems: 'center' }}>
          <View style={{ flex: 1, width: '100%', maxWidth: columna ?? undefined }}>{children}</View>
        </View>
      </View>
      {detenida ? <Detenida por={detencion} /> : null}
    </View>
  );
}

/**
 * What an earlier visit left unsent is brought to memory before anything is drawn, sent once
 * its own person is in, and a window that still holds some asks before it closes.
 */
function useCola(persona: string | null, esMostrador: boolean, tienda: string | null): boolean {
  const [lista, setLista] = useState(false);
  useEffect(() => {
    void cargar().then(() => setLista(true));
    const preguntar = (event: BeforeUnloadEvent) => {
      if (porEnviar() > 0) event.preventDefault();
    };
    window.addEventListener('beforeunload', preguntar);
    return () => window.removeEventListener('beforeunload', preguntar);
  }, []);
  useEffect(() => {
    setPersona(persona, esMostrador);
    if (lista && tienda !== null) adoptar(tienda);
    if (lista && persona !== null) queued();
  }, [lista, persona, esMostrador, tienda]);
  return lista;
}

function Menu({ pathname, esMostrador, mostrador }: { pathname: string; esMostrador: boolean; mostrador: CounterState | null }) {
  const { scale } = useDensity();
  const workspace = useWorkspace();
  const filas = menuDe(useMyRole());
  return (
    <View
      accessibilityRole="menu"
      style={{ width: MENU_ANCHO, backgroundColor: PALETTE.superficie, borderRightWidth: 1, borderRightColor: PALETTE.linea }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: scale.space, padding: scale.space }}>
        <Image source={VACA} resizeMode="contain" style={{ width: scale.iconSize * 1.2, height: scale.iconSize * 1.2 }} />
        <View style={{ flex: 1 }}>
          <Text numberOfLines={1} style={{ ...letraEncabezado(scale), color: PALETTE.tinta }}>
            {ES.hola.name}
          </Text>
          {workspace === null ? null : (
            <Text numberOfLines={1} style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.marca }}>
              {workspace.displayName}
            </Text>
          )}
        </View>
      </View>
      <ScrollView style={{ flex: 1 }}>
        {filas.map((fila) => (
          <Fila key={fila.key} fila={fila} pathname={pathname} />
        ))}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: PALETTE.linea, paddingVertical: scale.rowGap / 2 }}>
        <Instalar />
        {esMostrador ? <PieMostrador mostrador={mostrador} /> : <Fila fila={AL_PIE} pathname={pathname} />}
      </View>
    </View>
  );
}

/** At the foot of the counter's computer: what it is, who opened it, and under whose name it sells. */
function PieMostrador({ mostrador }: { mostrador: CounterState | null }) {
  const { scale } = useDensity();
  const abierta = mostrador?.state === 'abierta' ? mostrador : null;
  const cuando = formatMoment(abierta?.openedAt ?? null);
  const chico = { fontSize: scale.smallSize, color: PALETTE.tintaApagada } as const;
  return (
    <View style={{ paddingHorizontal: scale.space, paddingVertical: scale.rowGap, gap: scale.rowGap / 4 }}>
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.computadora.mostrador.nombre}</Text>
      {abierta === null || cuando === null ? null : (
        <Text style={chico}>{ES.computadora.mostrador.abrio(openerOf(abierta.openedBy), cuando.hora)}</Text>
      )}
      <Text style={chico}>{ES.computadora.mostrador.aNombre}</Text>
    </View>
  );
}

function Instalar() {
  const { scale } = useDensity();
  const instalar = useInstalar();
  if (instalar === null) return null;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={instalar}
      style={{ justifyContent: 'center', minHeight: scale.tapTarget * 0.85, paddingHorizontal: scale.space }}
    >
      <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.accion }}>{ES.computadora.instalar}</Text>
    </Pressable>
  );
}

function Fila({ fila, pathname }: { fila: FilaDeMenu; pathname: string }) {
  const { scale, mode } = useDensity();
  const en = estaEn(fila, pathname);
  const [ancho, alto] = mode === 'elder' ? OBJETOS.trazo.grande : OBJETOS.trazo.normal;
  const color = en ? PALETTE.accion : PALETTE.tinta;
  const abrir = () => {
    // A screen with work in it is asked first, as the tab bar does.
    const guard = currentTabGuard();
    // ⚠️ FROM A TAB A ROOM OPENS OVER THE TABS; from a room the next one takes its place, so
    // *Volver* always lands on the tab she was on and the browser never piles rooms up.
    const ir = () => (esPestana(pathname) ? router.navigate(fila.route) : router.dismissTo(fila.route));
    if (pathname === fila.route) return;
    if (guard === null) ir();
    else guard.onLeave(ir);
  };
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ selected: en }}
      onPress={abrir}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.space,
        minHeight: scale.tapTarget * 0.85,
        paddingHorizontal: scale.space,
        backgroundColor: en ? PALETTE.accionSuave : PALETTE.superficie,
      }}
    >
      <Icono name={fila.icon} size={scale.iconSize * 0.85} color={en ? PALETTE.accion : PALETTE.tintaApagada} />
      <View style={{ flex: 1, alignItems: 'flex-start' }}>
        <Text numberOfLines={1} style={{ fontSize: scale.bodySize, fontWeight: en ? '700' : '500', color }}>
          {fila.label}
        </Text>
        {en ? <Image source={TRAZO} tintColor={color} style={{ width: ancho, height: alto }} /> : null}
      </View>
    </Pressable>
  );
}
