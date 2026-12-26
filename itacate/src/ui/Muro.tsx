import { router, usePathname } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, type ReactNode } from 'react';
import { BackHandler, Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFase, useMiLlave, useTarjetas } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { AVISO_URL, TERMINOS_URL } from '@/auth/aviso';
import { sinDatos } from '@/auth/sinCuenta';
import { leerLlave } from '@/lib/llave';
import { pasaElMuro } from '@/lib/muro';
import { useFalloLaRed } from '@/lib/sinRed';
import { deviceStore } from '@/lib/store';
import { useAhora } from '@/lib/useAhora';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { BotonLleno } from '@/ui/BotonLleno';
import { OpcionesDeGuardar } from '@/ui/OpcionesDeGuardar';
import { Salidas } from '@/ui/Salidas';

// ============================================================================
// THE DAY SHE NEEDS AN ACCOUNT. Plan task `10.9p-iii` (wera-mx/pendientes#15), as the approved design draws it:
// *Guarda tu cuenta para seguir usando Wera*, the ways to save it, the terms and the aviso one tap away, and nothing
// to go to behind it. The rules are `@/lib/muro`'s.
//
// ⚠️ DRAWN OVER THE STACK, NEVER A SCREEN OF IT: a screen can be left with a gesture, a link or a notification, and
// this one ends only when she has an account. What is behind stays where it was, hidden from a screen reader too, and
// Android's back leaves the app. ⚠️ WITH NO SIGNAL SHE CANNOT SAVE, so it lets her show her code, once this phone has
// its key; the wall is back with the signal. ⚠️ THE KEY IS ASKED FOR BEFOREHAND, for someone who holds a card and has
// only ever scanned: without it that button would open on nothing.
// ============================================================================
export function ConMuro({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const fase = useFase(useAhora(60_000));
  // Off every network, or on one that did not answer when she tried to save (`@/lib/sinRed`).
  const noContesto = useFalloLaRed();
  const sinSenal = useSenal() === false || noContesto;
  const pathname = usePathname();
  const cerrado = fase.kind === 'muro' && !pasaElMuro(pathname, sinSenal);
  return (
    <View style={styles.todo}>
      <View style={styles.todo} accessibilityElementsHidden={cerrado} importantForAccessibility={cerrado ? 'no-hide-descendants' : 'auto'}>
        {children}
      </View>
      {sinDatos(session?.user) && pathname !== '/mi-codigo' && <LlaveDeAntemano />}
      {cerrado && <Muro sinSenal={sinSenal} usuario={session?.user.id ?? null} />}
    </View>
  );
}

/** This phone's *Mi código* key, asked for once she holds a card. Draws nothing. */
function LlaveDeAntemano() {
  const tarjetas = useTarjetas();
  return (tarjetas.data ?? []).length > 0 ? <PideLlave /> : null;
}

function PideLlave() {
  useMiLlave();
  return null;
}

function Muro({ sinSenal, usuario }: { sinSenal: boolean; usuario: string | null }) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    Keyboard.dismiss();
    const atras = BackHandler.addEventListener('hardwareBackPress', () => {
      BackHandler.exitApp();
      return true;
    });
    return () => atras.remove();
  }, []);
  const conCodigo = sinSenal && usuario !== null && leerLlave(deviceStore(), usuario) !== null;
  const abrir = (url: string) => () => {
    WebBrowser.openBrowserAsync(url).catch(() => {});
  };
  return (
    <View style={[StyleSheet.absoluteFill, styles.muro, { paddingTop: insets.top }]} accessibilityViewIsModal>
      <ScrollView
        contentContainerStyle={[styles.cuerpo, { paddingTop: SIZE.space * 2, paddingBottom: insets.bottom + SIZE.space * 2 }]}
      >
        <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }}>
          {ES.muro.titulo}
        </Text>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ES.muro.detalle}</Text>
        <OpcionesDeGuardar tras="tu" onGuardada={() => router.push({ pathname: '/guardar', params: { modo: 'listo' } })} />
        {conCodigo && <BotonLleno label={ES.muro.codigo} onPress={() => router.push('/mi-codigo')} />}
        <View style={styles.enlaces}>
          <Text accessibilityRole="link" onPress={abrir(AVISO_URL)} style={styles.enlace}>
            {ES.auth.aviso}
          </Text>
          <Text accessibilityRole="link" onPress={abrir(TERMINOS_URL)} style={styles.enlace}>
            {ES.hola.terminos}
          </Text>
        </View>
        {/* ⚠️ Whoever will not save it can still delete it here: Apple asks for that inside the app. */}
        <Salidas />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  todo: { flex: 1 },
  muro: { backgroundColor: PALETTE.fondo },
  cuerpo: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: SIZE.space * 2, gap: SIZE.space },
  enlaces: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', columnGap: SIZE.space * 1.5 },
  enlace: { paddingVertical: SIZE.space, fontSize: SIZE.smallSize, color: PALETTE.tintaApagada, textDecorationLine: 'underline' },
});
