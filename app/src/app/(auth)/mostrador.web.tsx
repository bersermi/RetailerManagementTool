import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ScrollView, View } from 'react-native';

import { groupedNumber } from '@/api/counter';
import { useMyCounter } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { delMostrador } from '@/lib/outboxDb.web';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { ESQUINA } from '@/theme/density';
import { letraNumero, letraTitulo } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { HOJA_ANCHO } from '@/theme/ventana';
import { BotonLleno } from '@/ui/BotonLleno';
import { Texto as Text } from '@/ui/Texto';

// ============================================================================
// THE COMPUTER THAT IS NOT OPEN YET (`0139`, card wera-mx/pendientes#50; the owner approved the
// drawing on 2026-12-26). Two ways in, side by side: her own account, or the counter's number.
//
// ⚠️ THE NUMBER WAITS FOR A TAP: showing it makes a login with nobody's account, and a visit to
// this page must not make one. A computer that was open and was closed asks for its next number
// by itself — whoever stands at it is waiting to sell.
//
// ⚠️ IT NEVER SAYS "OPENED": the read of its own state (`useMyCounter`) finds it, and the guard
// moves it to Vender.
// ============================================================================
export default function Mostrador() {
  const { scale } = useDensity();
  const { session, signInAsCounter, signInWithGoogle } = useAuth();
  const ancha = useAncha();
  const { state: counter, failed } = useMyCounter();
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
  const acabada = counter?.state === 'cerrada' ? session?.user.id ?? null : null;
  useEffect(() => {
    if (acabada === null) return;
    setCerrada(true);
    void pedir();
  }, [acabada, pedir]);

  const number = counter?.state === 'espera' ? counter.number : null;
  const esperando = busy || (session !== null && number === null && failed === null);
  const sinEnviar = delMostrador();
  const words = ES.computadora.mostrador;
  const texto = { fontSize: scale.bodySize, color: PALETTE.tintaApagada } as const;
  const mal = problem ?? failed;

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: PALETTE.fondo }}
      contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: scale.space * 2 }}
    >
      <View
        style={{
          width: '100%',
          maxWidth: ancha && !cerrada ? HOJA_ANCHO * 2 : HOJA_ANCHO,
          flexDirection: ancha ? 'row' : 'column',
          alignItems: ancha ? 'center' : 'stretch',
          gap: scale.space * 2,
        }}
      >
        {cerrada ? null : (
          <Tarjeta titulo={words.tuya}>
            <Text style={texto}>{words.tuyaTexto}</Text>
            <BotonLleno variante="discreto" label={ES.auth.google} onPress={() => void signInWithGoogle().then(setMine)} />
            <BotonLleno variante="discreto" label={words.conCorreo} onPress={() => router.push('/entrar')} />
            {mine === null ? null : <Text style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>{mine}</Text>}
          </Tarjeta>
        )}
        <Tarjeta titulo={cerrada ? words.cerrada : words.titulo}>
          <Text style={texto}>{number === null && !cerrada ? words.antes : cerrada ? words.cerradaTexto : words.texto}</Text>
          {number === null ? (
            <BotonLleno variante="principal" label={words.mostrar} busy={esperando} onPress={() => void pedir()} />
          ) : (
            <>
              <Text
                selectable
                accessibilityLabel={number.split('').join(' ')}
                style={{
                  ...letraNumero(scale),
                  fontSize: scale.moneySize * 3.6,
                  lineHeight: scale.moneySize * 4.6,
                  textAlign: 'center',
                  letterSpacing: scale.space / 4,
                  color: PALETTE.tinta,
                }}
              >
                {groupedNumber(number)}
              </Text>
              <Text style={{ ...texto, textAlign: 'center' }}>{words.dura}</Text>
              <Text style={texto}>{words.donde}</Text>
            </>
          )}
          {mal === null ? null : <Text style={{ ...texto, fontWeight: '600', color: PALETTE.error }}>{mal}</Text>}
          {sinEnviar === 0 ? null : (
            <View style={{ backgroundColor: PALETTE.atencionSuave, borderRadius: ESQUINA.boton, padding: scale.space }}>
              <Text style={{ fontSize: scale.bodySize, fontWeight: '600', color: PALETTE.atencion }}>{words.sinEnviar(sinEnviar)}</Text>
            </View>
          )}
          {/* ⚠️ Closed, the drawing leaves only the number; this is the way in for whoever has an account. */}
          {cerrada ? <BotonLleno variante="discreto" label={words.conCorreo} onPress={() => router.push('/entrar')} /> : null}
        </Tarjeta>
      </View>
    </ScrollView>
  );
}

function Tarjeta({ titulo, children }: { titulo: string; children: ReactNode }) {
  const { scale } = useDensity();
  const ancha = useAncha();
  return (
    <View
      style={{
        flex: ancha ? 1 : undefined,
        gap: scale.space,
        padding: scale.space * 1.5,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Text accessibilityRole="header" style={{ ...letraTitulo(scale), color: PALETTE.tinta }}>
        {titulo}
      </Text>
      {children}
    </View>
  );
}
