import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { numeroAgrupado } from '@/api/computadoras';
import { useMiMostrador } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { useDelMostrador } from '@/lib/cola';
import { DEL_LOCAL } from '@/lib/delLocal';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { letraNumero, letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { HOJA_ANCHO } from '@/theme/ventanaAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Text } from '@/ui/Texto';

// ============================================================================
// THE KITCHEN'S OWN DEVICE THAT IS NOT OPEN YET (`0139`, card wera-mx/pendientes#52; a tablet or a phone too since
// card wera-mx/pendientes#149, with the number alone: her own account is where she came from): Wera Tienda's screen, whose
// drawing the owner approved on 2026-12-26. Two ways in, side by side: her own account, or the counter's number.
//
// ⚠️ THE NUMBER WAITS FOR A TAP: showing it makes a login with nobody's account, and a visit to
// this page must not make one. A computer that was open and was closed asks for its next number
// by itself — whoever stands at it is waiting to hand over.
//
// ⚠️ IT NEVER SAYS "OPENED": the read of its own state (`useMiMostrador`) finds it, and the guard
// moves it to *Hoy*.
// ============================================================================
export default function Mostrador() {
  const { session, signInAsCounter, signInWithGoogle } = useAuth();
  const ancha = useAncha();
  const insets = useSafeAreaInsets();
  const { estado: counter, falla: failed } = useMiMostrador();
  const [cerrada, setCerrada] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [mine, setMine] = useState<string | null>(null);
  const asking = useRef(false);

  const pedir = useCallback(async () => {
    if (asking.current) return;
    asking.current = true;
    setBusy(true);
    setProblem(await signInAsCounter());
    setBusy(false);
    asking.current = false;
  }, [signInAsCounter]);

  // Closed: the same computer, waiting for another number under another login.
  const acabada = counter?.estado === 'cerrada' ? session?.user.id ?? null : null;
  useEffect(() => {
    if (acabada === null) return;
    setCerrada(true);
    void pedir();
  }, [acabada, pedir]);

  const number = counter?.estado === 'espera' ? counter.numero : null;
  const esperando = busy || (session !== null && number === null && failed === null);
  const sinEnviar = useDelMostrador();
  const words = ES.mostrador;
  const texto = { fontSize: SIZE.bodySize, color: PALETTE.tintaApagada } as const;
  const mal = problem ?? failed;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: PALETTE.fondo }}
      contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: SIZE.space * 2, paddingTop: insets.top + SIZE.space * 2, paddingBottom: insets.bottom + SIZE.space * 2 }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: ancha && !cerrada && EN_NAVEGADOR ? HOJA_ANCHO * 2 : HOJA_ANCHO,
          flexDirection: ancha ? 'row' : 'column',
          alignItems: ancha ? 'center' : 'stretch',
          gap: SIZE.space * 2,
        }}
      >
        {cerrada || !EN_NAVEGADOR ? null : (
          <Tarjeta titulo={words.tuya}>
            <Text style={texto}>{words.tuyaTexto}</Text>
            <BotonLleno variante="discreto" label={ES.auth.google} onPress={() => void signInWithGoogle().then(setMine)} />
            <BotonLleno variante="discreto" label={words.conCorreo} onPress={() => router.push({ pathname: '/entrar', params: { cuenta: 'tengo' } })} />
            {mine === null ? null : <Text style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>{mine}</Text>}
          </Tarjeta>
        )}
        <Tarjeta titulo={cerrada ? DEL_LOCAL.cerrada : DEL_LOCAL.titulo}>
          <Text style={texto}>{number === null && !cerrada ? words.antes : cerrada ? words.cerradaTexto : words.texto}</Text>
          {number === null ? (
            <BotonLleno variante="principal" label={words.mostrar} busy={esperando} onPress={() => void pedir()} />
          ) : (
            <>
              <Text
                selectable
                numberOfLines={ancha ? undefined : 1}
                adjustsFontSizeToFit={!ancha}
                accessibilityLabel={number.split('').join(' ')}
                style={{
                  ...letraNumero(SIZE),
                  fontSize: SIZE.numeroSize * (ancha ? 3.6 : 2),
                  lineHeight: SIZE.numeroSize * (ancha ? 4.6 : 2.6),
                  textAlign: 'center',
                  letterSpacing: SIZE.space / 4,
                  color: PALETTE.tinta,
                }}
              >
                {numeroAgrupado(number)}
              </Text>
              <Text style={{ ...texto, textAlign: 'center' }}>{words.dura}</Text>
              <Text style={texto}>{words.donde}</Text>
            </>
          )}
          {mal === null ? null : <Text style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>{mal}</Text>}
          {sinEnviar === 0 ? null : (
            <View style={{ backgroundColor: PALETTE.accionSuave, borderRadius: ESQUINA.boton, padding: SIZE.space }}>
              <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.accion }}>{words.sinEnviar(sinEnviar)}</Text>
            </View>
          )}
          {/* ⚠️ Closed, the drawing leaves only the number; this is the way in for whoever has an account. */}
          {cerrada ? <BotonLleno variante="discreto" label={words.conCorreo} onPress={() => router.push({ pathname: '/entrar', params: { cuenta: 'tengo' } })} /> : EN_NAVEGADOR ? null : <BotonLleno variante="discreto" label={ES.hola.volver} onPress={() => (router.canGoBack() ? router.back() : router.replace('/hola'))} />}
        </Tarjeta>
      </View>
    </ScrollView>
  );
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  const ancha = useAncha();
  return (
    <View
      style={{
        flex: ancha ? 1 : undefined,
        gap: SIZE.space,
        padding: SIZE.space * 1.5,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}
