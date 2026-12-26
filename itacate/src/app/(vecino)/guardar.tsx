import { Redirect, router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useEffect, useRef, useState } from 'react';
import { Keyboard, Linking, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Union } from '@/api/cuenta';
import { useEntrarConLoMio } from '@/api/hooks';
import { useAuth } from '@/auth/AuthProvider';
import { AVISO_URL } from '@/auth/aviso';
import { sinDatos } from '@/auth/sinCuenta';
import { forgotPasswordUrl } from '@/auth/support';
import { modoDe, resumenDe, trasDe } from '@/lib/guardar';
import { parametro } from '@/lib/paginas';
import { anotarIntento } from '@/lib/sinRed';
import { SUPPORT_WHATSAPP } from '@/lib/supportWhatsapp';
import { sellosPorJuntarUrl } from '@/lib/tu';
import { ES } from '@/strings';
import { ESQUINA } from '@/theme/density';
import { PALETTE, SIZE } from '@/theme/palette';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Casilla } from '@/ui/Casilla';
import { Formulario } from '@/ui/Formulario';
import { Llega } from '@/ui/Llega';
import { Proveedores } from '@/ui/Proveedores';

// ============================================================================
// SAVING HER ACCOUNT WITH A FORM, AND GOING INTO THE ONE SHE HAD. Plan task `10.9p-ii-b`
// (wera-mx/pendientes#14), as the approved design draws it: *Tu cuenta* (`modo=correo`), *Entrar*
// (`modo=entrar`), and what was done, said once.
//
// ⚠️ NOT THE WAY IN: `(auth)` is for who has no login, and she has one — the guard would take her out of
// it. The rules are the same modules' (`@/auth/credentials`), and the words of the boxes the same.
// ⚠️ *Tu cuenta* writes on the login she has; *Entrar* leaves it for another, so it goes through
// `useEntrarConLoMio`, which keeps what this phone has before anything else.
// ⚠️ IT ENDS WHERE SHE WAS (`tras`): the dish she was reserving, her prize — or *Mis cocinas*, where her
// stamps are, after *Tú*. Before a reservation nothing is said in between unless something was joined: the
// plate is what she came for.
// ============================================================================

type Fin =
  | { readonly kind: 'listo' }
  | { readonly kind: 'dentro' }
  | { readonly kind: 'porJuntar' }
  | { readonly kind: 'sinJuntar' }
  | { readonly kind: 'unidas'; readonly union: Union };

export default function Guardar() {
  const params = useLocalSearchParams<{ modo?: string; tras?: string }>();
  const tras = trasDe(parametro(params.tras));
  const alAbrir = modoDe(parametro(params.modo));
  const { session, guardarConCorreo, signIn, signInWithGoogle, signInWithApple } = useAuth();
  const entrarConLoMio = useEntrarConLoMio();
  const insets = useSafeAreaInsets();

  const [modo, setModo] = useState(alAbrir);
  const [fin, setFin] = useState<Fin | null>(
    alAbrir === 'listo' ? { kind: 'listo' } : alAbrir === 'sinjuntar' ? { kind: 'sinJuntar' } : null,
  );
  /** Read once: her login has data the moment it is saved, before this screen has said so. */
  const [habiaQueGuardar] = useState(() => sinDatos(session?.user));
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problema, setProblema] = useState<string | null>(null);
  useEffect(() => {
    if (problema !== null) anotarIntento(problema);
  }, [problema]);
  const surnameBox = useRef<TextInput>(null);
  const emailBox = useRef<TextInput>(null);
  const passwordBox = useRef<TextInput>(null);
  const numero = SUPPORT_WHATSAPP;
  const entrando = modo === 'entrar';

  // Someone whose account is saved has nothing to do here (a link, or *Volver* after saving).
  if (!habiaQueGuardar && fin === null) return <Redirect href="/tu" />;

  function seguir() {
    if (tras !== 'tu' && router.canGoBack()) router.back();
    else router.dismissTo('/mis-cocinas');
  }

  async function intentar(hacer: () => Promise<void>) {
    if (busy) return;
    Keyboard.dismiss();
    setBusy(true);
    setProblema(null);
    try {
      await hacer();
    } finally {
      setBusy(false);
    }
  }

  const guardar = () =>
    intentar(async () => {
      const guardado = await guardarConCorreo(email, password, firstName, lastName, accepted);
      if (guardado.kind === 'yaTiene') setProblema(ES.guardar.yaTiene);
      else if (guardado.kind === 'problema') setProblema(guardado.mensaje);
      else if (guardado.kind === 'guardada') {
        if (tras === 'apartar') seguir();
        else setFin({ kind: 'listo' });
      }
    });

  const entrar = (como: () => Promise<string | null>) =>
    intentar(async () => {
      const entrado = await entrarConLoMio(como);
      if (entrado.kind === 'problema') setProblema(entrado.mensaje);
      else if (entrado.kind === 'porJuntar') setFin({ kind: 'porJuntar' });
      else if (entrado.kind === 'sinJuntar') setFin({ kind: 'sinJuntar' });
      else if (entrado.kind === 'guardada') setFin({ kind: 'listo' });
      else if (entrado.kind === 'dentro') {
        if (entrado.union !== null) setFin({ kind: 'unidas', union: entrado.union });
        else if (tras === 'apartar') seguir();
        else setFin({ kind: 'dentro' });
      }
    });

  if (fin !== null) {
    const titulo =
      fin.kind === 'listo' ? ES.guardar.listo.titulo : fin.kind === 'unidas' ? ES.guardar.unidas.titulo : ES.guardar.dentro.titulo;
    const lineas =
      fin.kind === 'listo'
        ? [ES.guardar.listo.detalle]
        : fin.kind === 'unidas'
          ? resumenDe(fin.union)
          : fin.kind === 'porJuntar'
            ? [ES.guardar.dentro.porJuntar]
            : fin.kind === 'sinJuntar'
              ? [ES.guardar.sinJuntar.detalle]
              : [];
    return (
      <View style={styles.pantalla}>
        <Banda titulo={titulo} />
        <View style={[styles.cuerpo, { flex: 1, paddingBottom: SIZE.space * 2 + insets.bottom }]}>
          {lineas.length > 0 && (
            <Llega i={0} style={styles.hoja}>
              {lineas.map((linea) => (
                <Text key={linea} style={styles.linea}>
                  {linea}
                </Text>
              ))}
            </Llega>
          )}
          {fin.kind === 'sinJuntar' && numero !== null && (
            <Llega i={1}>
              <BotonLleno
                icon="whatsapp"
                label={ES.guardar.sinJuntar.escribenos}
                onPress={() => {
                  Linking.openURL(sellosPorJuntarUrl(numero)).catch(() => {});
                }}
              />
            </Llega>
          )}
          <Llega i={1}>
            <BotonLleno variante="principal" label={ES.guardar.seguir} onPress={seguir} />
          </Llega>
        </View>
      </View>
    );
  }

  const openAviso = () => {
    if (!busy) WebBrowser.openBrowserAsync(AVISO_URL).catch(() => {});
  };
  const { conCorreo, entrar: deEntrar } = ES.guardar;

  return (
    <View style={styles.pantalla}>
      <Banda
        titulo={entrando ? deEntrar.titulo : conCorreo.titulo}
        volver={{ label: ES.guardar.volver, onPress: () => !busy && (router.canGoBack() ? router.back() : router.replace('/tu')) }}
      />
      <Formulario contentContainerStyle={[styles.cuerpo, { paddingBottom: SIZE.space * 2 + insets.bottom }]}>
        <Llega i={0}>
          <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tintaApagada }}>
            {entrando ? deEntrar.detalle : conCorreo.detalle}
          </Text>
        </Llega>
        <Llega i={1} style={{ gap: SIZE.space }}>
          {entrando ? (
            <>
              <Proveedores busy={busy} onGoogle={() => void entrar(signInWithGoogle)} onApple={() => void entrar(signInWithApple)} />
              <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' }}>{ES.auth.orEmail}</Text>
            </>
          ) : (
            <View style={{ flexDirection: 'row', gap: SIZE.space }}>
              <Campo
                grows
                label={ES.auth.nameLabel}
                value={firstName}
                onChangeText={setFirstName}
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="given-name"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => surnameBox.current?.focus()}
                editable={!busy}
              />
              <Campo
                grows
                ref={surnameBox}
                label={ES.auth.surnameLabel}
                value={lastName}
                onChangeText={setLastName}
                autoCapitalize="words"
                autoCorrect={false}
                autoComplete="family-name"
                returnKeyType="next"
                submitBehavior="submit"
                onSubmitEditing={() => emailBox.current?.focus()}
                editable={!busy}
              />
            </View>
          )}
          <Campo
            ref={emailBox}
            label={ES.auth.emailLabel}
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="email"
            keyboardType="email-address"
            returnKeyType="next"
            submitBehavior="submit"
            onSubmitEditing={() => passwordBox.current?.focus()}
            editable={!busy}
          />
          <Campo
            ref={passwordBox}
            label={ES.auth.passwordLabel}
            value={password}
            onChangeText={setPassword}
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete={entrando ? 'current-password' : 'new-password'}
            secureTextEntry
            mostrable
            returnKeyType={entrando ? 'go' : 'done'}
            onSubmitEditing={() => (entrando ? void entrar(() => signIn(email, password)) : Keyboard.dismiss())}
            editable={!busy}
          />
          {!entrando && (
            <Casilla
              ticked={accepted}
              onToggle={() => setAccepted(!accepted)}
              label={`${ES.auth.avisoAcceptLead}${ES.auth.aviso}`}
              disabled={busy}
            >
              <Text style={{ fontSize: SIZE.bodySize, flexShrink: 1, color: PALETTE.tinta }}>
                {ES.auth.avisoAcceptLead}
                <Text accessibilityRole="link" onPress={openAviso} style={{ textDecorationLine: 'underline', fontWeight: '600' }}>
                  {ES.auth.aviso}
                </Text>
              </Text>
            </Casilla>
          )}
          {problema !== null && (
            <Text accessibilityLiveRegion="polite" style={{ fontSize: SIZE.bodySize, lineHeight: 22, fontWeight: '600', color: PALETTE.error }}>
              {problema}
            </Text>
          )}
          <BotonLleno
            variante="principal"
            label={entrando ? ES.auth.signIn : conCorreo.boton}
            busy={busy}
            onPress={() => void (entrando ? entrar(() => signIn(email, password)) : guardar())}
          />
          {entrando && numero !== null && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                Linking.openURL(forgotPasswordUrl(numero, email)).catch(() => {});
              }}
              style={styles.liga}
            >
              <Text style={styles.ligaTexto}>{ES.auth.forgotPassword}</Text>
            </Pressable>
          )}
          {!entrando && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                setProblema(null);
                setModo('entrar');
              }}
              style={styles.liga}
            >
              <Text style={[styles.ligaTexto, { fontWeight: '700', color: PALETTE.accion }]}>{ES.guardar.tengo}</Text>
            </Pressable>
          )}
        </Llega>
      </Formulario>
    </View>
  );
}

const styles = StyleSheet.create({
  pantalla: { flex: 1, backgroundColor: PALETTE.fondo },
  cuerpo: { paddingHorizontal: SIZE.space * 2, paddingTop: SIZE.space * 2, gap: SIZE.space },
  hoja: { gap: SIZE.rowGap, padding: SIZE.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.superficie },
  linea: { fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta },
  liga: { minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center' },
  ligaTexto: { fontSize: SIZE.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' },
});
