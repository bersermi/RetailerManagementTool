import { router, usePathname, useSegments } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, BackHandler, Keyboard, Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { apiErrorMessage } from '@/api/errors';
import { useGuardarPoderes, useKitchen, usePersonas, useRelevo } from '@/api/hooks';
import { porQueNo } from '@/api/poderes';
import { nadieContesto, type Quien, quienesEntran } from '@/api/turno';
import { useAuth } from '@/auth/AuthProvider';
import { groupOf } from '@/auth/guard';
import { Debajo } from '@/lib/debajo';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { entrarConPin, entrarSinRevisar, guardarGente, ponerBloqueado, salir, tocado, useGente, useTurno, yaPaso } from '@/lib/turno';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { TITULO_HASTA } from '@/theme/useLetraGrande';
import { HOJA_ANCHO, PARA_CLIENTES } from '@/theme/ventanaAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Intro, PIN_DESDE, Puntos, usePinEscrito } from '@/ui/PinEscrito';
import { Teclado } from '@/ui/Teclado';
import { Text } from '@/ui/Texto';

// ============================================================================
// *¿QUIÉN ERES?*, OVER THE KITCHEN'S OWN DEVICE. Card wera-mx/pendientes#151. Each taps her name and puts her PIN,
// and what is done from then on is hers (`@/lib/turno`). Two minutes with nobody touching it and it asks again.
//
// ⚠️ ONLY THERE, and only with the team on and somebody with a PIN: on a person's own phone nothing of this is
// drawn, and a device of a kitchen without PINs works as it did.
// ⚠️ THE SCREEN STAYS UNDER IT: the same person finds what she was writing; another starts at *Hoy*.
// ⚠️ THE KITCHEN'S SCREEN NEVER HIDES ITS ORDERS: it hangs on a wall with nobody touching it. Whoever opened it
// leaves after two minutes all the same, and it asks who it is on the way to anywhere else.
// NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11).
// ============================================================================

const NO_SE_TAPA: readonly string[] = ['/comandas', PARA_CLIENTES];
const CADA_MS = 5_000;

/** `lista`: whether this window may record; on a computer, only the one that holds the queue. */
export function ConQuien({ children, lista = true }: { children: ReactNode; lista?: boolean }) {
  const { session } = useAuth();
  const kitchen = useKitchen();
  const adentro = groupOf(useSegments()) === 'cocina';
  const ruta = usePathname();
  const usuario = lista && session?.user.is_anonymous === true ? session.user.id : null;
  const cocina = usuario === null ? null : (kitchen?.id ?? null);
  const equipo = usePersonas(cocina);
  const guardada = useGente(cocina);
  const turno = useTurno(cocina);
  const gente = equipo.data === undefined ? guardada : quienesEntran(equipo.data);
  const bloqueado = usuario !== null && cocina !== null && adentro && 0 < gente.length && turno === null && !NO_SE_TAPA.includes(ruta);
  useRelevo(cocina, turno?.id ?? null);

  const leida = equipo.data;
  useEffect(() => {
    if (cocina !== null && leida !== undefined) guardarGente({ cocina, personas: quienesEntran(leida) });
  }, [cocina, leida]);

  // Removed, without a PIN any more, or the device opened under another login.
  const sobra = turno !== null && (turno.usuario !== usuario || (leida !== undefined && !quienesEntran(leida).some((p) => p.id === turno.persona)));
  useEffect(() => {
    if (sobra) salir();
  }, [sobra]);

  const hayTurno = turno !== null;
  useEffect(() => {
    if (!hayTurno) return undefined;
    const ver = () => {
      if (yaPaso()) salir();
    };
    const cada = setInterval(ver, CADA_MS);
    // ⚠️ A clock stops with the app out of sight: it is asked on the way back, before anybody reads the screen.
    const vuelve = AppState.addEventListener('change', (estado) => estado === 'active' && ver());
    const soltar = EN_NAVEGADOR ? oirLaVentana() : undefined;
    return () => {
      clearInterval(cada);
      vuelve.remove();
      soltar?.();
    };
  }, [hayTurno]);

  useEffect(() => {
    ponerBloqueado(bloqueado);
    if (!bloqueado) return undefined;
    Keyboard.dismiss();
    if (EN_NAVEGADOR) return sinEscape();
    const atras = BackHandler.addEventListener('hardwareBackPress', () => true);
    return () => atras.remove();
  }, [bloqueado]);

  // ⚠️ What the last one had open is not the next one's to find.
  const estuvo = useRef<string | null>(null);
  const persona = turno?.persona ?? null;
  useEffect(() => {
    if (persona === null) return;
    if (estuvo.current !== null && estuvo.current !== persona) router.dismissTo('/');
    estuvo.current = persona;
  }, [persona]);

  const debajo = useRef<View>(null);
  useEffect(() => {
    if (EN_NAVEGADOR) (debajo.current as unknown as HTMLElement | null)?.toggleAttribute('inert', bloqueado);
  }, [bloqueado]);

  return (
    <View
      style={{ flex: 1 }}
      onStartShouldSetResponderCapture={() => {
        tocado();
        return false;
      }}
    >
      <View ref={debajo} style={{ flex: 1 }} pointerEvents={bloqueado ? 'none' : 'auto'} accessibilityElementsHidden={bloqueado} importantForAccessibility={bloqueado ? 'no-hide-descendants' : 'auto'}>
        <Debajo.Provider value={bloqueado}>{children}</Debajo.Provider>
      </View>
      {bloqueado ? <QuienEres usuario={usuario} cocina={cocina} nombre={kitchen?.displayName ?? null} gente={gente} otraVez={() => void equipo.refetch()} /> : null}
    </View>
  );
}

/** Escape would close what is under the question, and with it a sale half made. */
function sinEscape(): () => void {
  const tecla = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
  };
  window.addEventListener('keydown', tecla, true);
  return () => window.removeEventListener('keydown', tecla, true);
}

/** A computer is used without a tap: its keys, and its wheel. ⚠️ On the way down: a pad on screen keeps its keys to itself (`lib/teclas.web`). */
function oirLaVentana(): () => void {
  const que = ['pointerdown', 'keydown', 'wheel'] as const;
  for (const uno of que) window.addEventListener(uno, tocado, { passive: true, capture: true });
  return () => {
    for (const uno of que) window.removeEventListener(uno, tocado, { capture: true });
  };
}

function QuienEres({ usuario, cocina, nombre, gente, otraVez }: { usuario: string; cocina: string; nombre: string | null; gente: readonly Quien[]; otraVez: () => void }) {
  const t = ES.quienEres;
  const insets = useSafeAreaInsets();
  const senal = useSenal();
  const guardarPoderes = useGuardarPoderes();
  const [elegida, setElegida] = useState<string | null>(null);
  const pin = usePinEscrito();
  const [busy, setBusy] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const [cortada, setCortada] = useState(false);
  const quien = gente.find((p) => p.id === elegida);
  const sinSenal = senal === false || cortada;
  const texto = { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta, textAlign: 'center' } as const;

  // Somebody was added, or given a PIN, since it was last read.
  const leer = useRef(otraVez);
  useEffect(() => leer.current(), []);

  function elegir(id: string | null) {
    setElegida(id);
    pin.borrar();
    setProblema(null);
    setCortada(false);
  }

  async function entrar() {
    if (busy || quien === undefined) return;
    const suyo = pin.leer();
    if (suyo.length < PIN_DESDE) return setProblema(ES.permiso.faltaPin);
    setBusy(true);
    pin.borrar();
    try {
      const r = await entrarConPin({ usuario, cocina, quien }, suyo, guardarPoderes);
      if (!r.si) setProblema(porQueNo(r, quien.nombre));
    } catch (thrown) {
      if (nadieContesto(thrown)) setCortada(true);
      else setProblema(apiErrorMessage(thrown));
    } finally {
      setBusy(false);
    }
  }

  return (
    <View accessibilityViewIsModal style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, backgroundColor: PALETTE.fondo }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: SIZE.space * 1.5, paddingTop: insets.top + SIZE.space * 1.5, paddingBottom: insets.bottom + SIZE.space * 1.5 }}
      >
        <View style={{ width: '100%', maxWidth: HOJA_ANCHO, gap: SIZE.space }}>
          {nombre !== null && <Text style={{ fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.marca, textAlign: 'center' }}>{nombre}</Text>}
          <Text accessibilityRole="header" maxFontSizeMultiplier={TITULO_HASTA} style={{ ...letraTitulo(SIZE), color: PALETTE.tinta, textAlign: 'center' }}>
            {quien === undefined ? t.titulo : t.hola(quien.nombre)}
          </Text>
          {quien === undefined ? (
            <>
              <Text style={{ ...texto, color: PALETTE.tintaApagada }}>{t.toca}</Text>
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: SIZE.rowGap }}>
                {gente.map((p) => (
                  <Pressable
                    key={p.id}
                    accessibilityRole="button"
                    accessibilityLabel={p.nombre}
                    onPress={() => elegir(p.id)}
                    style={({ pressed }) => ({
                      flexGrow: 1,
                      flexBasis: '45%',
                      minHeight: 72,
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: SIZE.space,
                      borderRadius: ESQUINA.boton,
                      borderWidth: 1,
                      borderColor: PALETTE.linea,
                      backgroundColor: pressed ? PALETTE.accionSuave : PALETTE.superficie,
                    })}
                  >
                    <Text style={{ fontSize: SIZE.bodySize + 2, fontWeight: '700', color: PALETTE.tinta, textAlign: 'center' }}>{p.nombre}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={{ ...texto, fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada }}>{t.noEstas}</Text>
            </>
          ) : sinSenal ? (
            <>
              <Text accessibilityLiveRegion="polite" style={texto}>{t.sinSenal}</Text>
              <BotonLleno variante="principal" label={t.entrarSinRevisar} onPress={() => entrarSinRevisar({ usuario, cocina, quien })} />
              {cortada && <BotonLleno variante="discreto" label={ES.permiso.otraVez} onPress={() => setCortada(false)} />}
            </>
          ) : (
            <>
              <Text style={texto}>{t.pon}</Text>
              <Puntos cuantos={pin.cuantos} mal={problema !== null} />
              {problema !== null && (
                <Text accessibilityLiveRegion="polite" style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>
                  {problema}
                </Text>
              )}
              <Teclado
                onTecla={(tecla) => {
                  if (busy) return;
                  setProblema(null);
                  pin.tecla(tecla);
                }}
              />
              <Intro onIntro={() => void entrar()} />
              <BotonLleno variante="principal" label={busy ? t.entrando : t.entrar} busy={busy} onPress={() => void entrar()} />
            </>
          )}
          {quien !== undefined && (busy ? <ActivityIndicator color={PALETTE.accion} /> : <BotonLleno variante="discreto" label={t.otra} onPress={() => elegir(null)} />)}
        </View>
      </ScrollView>
    </View>
  );
}

/** Who is inside, and the way to leave it to somebody else. Nothing on a person's own phone. `tira`: over the tabs of a narrow screen. */
export function QuienEsta({ tira = false }: { tira?: boolean }) {
  const turno = useTurno(useKitchen()?.id ?? null);
  if (turno === null) return null;
  const t = ES.quienEres;
  return (
    <View
      style={{
        flexDirection: tira ? 'row' : 'column',
        flexWrap: 'wrap',
        alignItems: tira ? 'center' : 'stretch',
        justifyContent: 'space-between',
        columnGap: SIZE.space,
        paddingHorizontal: SIZE.space,
        ...(tira ? { backgroundColor: PALETTE.accionSuave } : null),
      }}
    >
      <View style={{ flexShrink: 1, paddingVertical: tira ? SIZE.rowGap / 2 : 0 }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{turno.nombre}</Text>
        {(!tira || turno.como !== 'pin') && (
          <Text style={{ fontSize: SIZE.smallSize, lineHeight: 18, color: PALETTE.tintaApagada }}>{turno.como === 'pin' ? t.aSuNombre : tira ? t.sinRevisarCorto : t.sinRevisar}</Text>
        )}
      </View>
      <Pressable accessibilityRole="button" onPress={salir} style={{ minHeight: SIZE.tapTarget, justifyContent: 'center' }}>
        <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{t.cambiar}</Text>
      </Pressable>
    </View>
  );
}
