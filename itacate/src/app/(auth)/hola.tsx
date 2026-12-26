import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useState } from 'react';
import { Text, View } from 'react-native';

import { useAuth } from '@/auth/AuthProvider';
import { AVISO_URL, TERMINOS_URL } from '@/auth/aviso';
import { esperarTienda } from '@/lib/deLaTienda';
import { releaseSplash } from '@/lib/splash';
import { deviceStore, firstTime } from '@/lib/store';
import { useSenal } from '@/lib/useSenal';
import { ES } from '@/strings';
import { OPENING_KEY } from '@/theme/apertura';
import { TITULO } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { Apertura } from '@/ui/Apertura';
import { BotonLleno } from '@/ui/BotonLleno';

// ============================================================================
// THE FIRST SCREEN — *DESCUBRE LOS SABORES, A MEJOR PRECIO*. The owner's word of 2026-12-07
// (*"It isn't showing the animation of the cow as with Wera Cocina"*): the first run the
// family-shell page drew for both siblings (ruled 2026-11-05), as Wera Cocina's
// `(auth)/hola` (`10.5-v-d`) builds it — the cow's opening on the neighbours' blue
// (`@/ui/Apertura`), *Wera* and its line.
//
// ⚠️ `10.9p-ii-a` (his yes of 2026-12-24): *EMPEZAR*, WITH NO FORM. One tap signs her in with
// no data (`@/auth/sinCuenta`) and the guard takes her on — to the kitchen whose link or
// poster brought her (`paraDespues`), else to *Cerca*. Tapping it accepts the terms and the
// aviso, said under it, each one tap away. *Ya tengo cuenta* opens the way in on *Entrar*,
// whose link still makes an account by hand. ⚠️ WITH NO SIGNAL IT SAYS SO AND WAITS: nothing
// is sent, and the sentence leaves when the signal comes back. ⚠️ WHERE IT MAY NOT START
// WITHOUT AN ACCOUNT (`entradaDe`'s `crear`) it opens *Crear cuenta*, as this screen's first
// button did until now.
//
// Where `@/auth/guard` sends anyone signed out. ⚠️ THE OPENING PLAYS ONCE PER PHONE
// (`OPENING_KEY`): every later time — signed out, or back from the way in — the screen
// opens settled. ⚠️ THE SPLASH IS LET GO HERE, once the cow's pictures are in
// (`@/lib/splash`); every other screen's is let go by the guard. ⚠️ NO CHECK CAN SEE THE
// MOTION (ADR-035 §2.11): the emulator and his phones are the instruments; what is
// pinned is its geometry and its wiring (`test/primera.test.ts`).
// ============================================================================
export default function Hola() {
  // ⚠️ ASKED ONCE PER MOUNT: `firstTime` writes as it answers.
  const [plays] = useState(() => firstTime(deviceStore(), OPENING_KEY));
  const { empezar } = useAuth();
  const senal = useSenal();
  const [ocupado, setOcupado] = useState(false);
  /** She tapped with no signal: said while there is none. */
  const [esperaSenal, setEsperaSenal] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  const aviso = esperaSenal && senal === false ? ES.auth.errors.offline : problema;

  async function entrar() {
    if (ocupado) return;
    setProblema(null);
    setEsperaSenal(senal === false);
    if (senal === false) return;
    setOcupado(true);
    try {
      // `10.9p-iv`: the kitchen whose poster brought her, if the store is still answering.
      await esperarTienda();
      const entrada = await empezar();
      if (entrada.kind === 'crear') router.push('/entrar');
      if (entrada.kind === 'problema') setProblema(entrada.mensaje);
    } finally {
      setOcupado(false);
    }
  }

  // A failure to open says nothing: the likely one is a second tap on an open page.
  const abrir = (url: string) => () => {
    WebBrowser.openBrowserAsync(url).catch(() => {});
  };
  const enlace = { textDecorationLine: 'underline', fontWeight: '600', color: PALETTE.tinta } as const;
  const quieta = { fontSize: SIZE.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' } as const;

  return (
    <Apertura
      plays={plays}
      onCargada={releaseSplash}
      palabras={
        <View style={{ alignItems: 'center', gap: SIZE.rowGap }}>
          <Text accessibilityRole="header" style={{ fontSize: SIZE.titleSize + SIZE.space * 0.75, ...TITULO, color: PALETTE.tinta, textAlign: 'center' }}>
            {ES.nombre}
          </Text>
          <Text style={{ fontSize: SIZE.bodySize + 1, color: PALETTE.tintaApagada, textAlign: 'center' }}>{ES.lema}</Text>
        </View>
      }
      botones={
        <View style={{ gap: SIZE.space }}>
          {aviso !== null && (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error, textAlign: 'center' }}>
              {aviso}
            </Text>
          )}
          <BotonLleno variante="principal" label={ES.hola.empezar} busy={ocupado} onPress={() => void entrar()} />
          <Text style={quieta}>
            {ES.hola.aceptas}
            <Text accessibilityRole="link" onPress={abrir(TERMINOS_URL)} style={enlace}>
              {ES.hola.terminos}
            </Text>
            {ES.hola.yEl}
            <Text accessibilityRole="link" onPress={abrir(AVISO_URL)} style={enlace}>
              {ES.auth.aviso}
            </Text>
            {ES.hola.punto}
          </Text>
          <BotonLleno
            variante="discreto"
            label={ES.hola.tengo}
            onPress={() => {
              if (!ocupado) router.push({ pathname: '/entrar', params: { cuenta: 'tengo' } });
            }}
          />
          <Text style={quieta}>{ES.hola.misma}</Text>
        </View>
      }
    />
  );
}
