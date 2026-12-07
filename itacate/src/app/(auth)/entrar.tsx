import {
  AppleAuthenticationButton,
  AppleAuthenticationButtonStyle,
  AppleAuthenticationButtonType,
} from 'expo-apple-authentication';
import { router, useLocalSearchParams } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useRef, useState } from 'react';
import { Image, Keyboard, Linking, Pressable, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/auth/AuthProvider';
import { AVISO_URL } from '@/auth/aviso';
import { forgotPasswordUrl } from '@/auth/support';
import { SUPPORT_WHATSAPP } from '@/lib/supportWhatsapp';
import { ES } from '@/strings';
import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Banda } from '@/ui/Banda';
import { BotonLleno } from '@/ui/BotonLleno';
import { Campo } from '@/ui/Campo';
import { Casilla } from '@/ui/Casilla';
import { Formulario } from '@/ui/Formulario';
import { Llega } from '@/ui/Llega';

// ============================================================================
// THE WAY IN. Plan task `10.5-iii-a`.
//
// ⚠️ WERA COCINA'S *ENTRAR*, WHICH IS WERA'S (`cocina/src/app/(auth)/entrar.tsx`;
// `app/src/app/(auth)/entrar.tsx`, plans `5a-iii-a`, `5b.7`, `5R-d-iii`, `5R-k`,
// `8g`, with their rulings): Google and Apple first — one tap, no typing — with
// the aviso's line under them, because a provider makes an account without
// passing the box below (the owner, 2026-10-12); then the email: *Crear cuenta*
// asks the name in two boxes and the aviso's tick (2026-09-18 and 2026-10-10),
// *Entrar* asks the address and the password and nothing else. Every word is
// Wera's.
//
// ⚠️⚠️ IT OPENS ON *CREAR CUENTA*, AS WERA COCINA'S DOES: no doors come before
// it, and almost everyone who reaches it is a new neighbour. Typing an address
// and a password into *Entrar* with no account answers *"El correo o la
// contraseña no son correctos"*, which tells her nothing true; into *Crear
// cuenta* with an account, *"Ese correo ya tiene una cuenta. Entra con tu
// contraseña"*, which tells her what to do. A link swaps the halves.
//
// ⚠️ `10.5-v-a`: THE APP'S LINE FIRST, ON BOTH HALVES (`ES.lema`, the owner's
// ruling of 2026-11-05) — where the app first greets her, until the first run
// gave it a screen of its own (the owner's word of 2026-12-07).
// ⚠️ REACHED FROM THE OPENING (`(auth)/hola`), ON THE HALF SHE PICKED THERE, as
// Wera Cocina's is (`10.5-v-d`) — *Crear cuenta* on its own, *Ya tengo cuenta*
// with `cuenta=tengo` on *Entrar*; the link still swaps them — with *Volver* back
// to it. Where the line was, one sentence: the account is the same in the three
// apps (the family-shell page's *Tu cuenta*).
// ⚠️ `10.5-v-b`: ITS TITLE IN NUNITO (`@/ui/Banda`) AND ONE ENTRANCE (`@/ui/Llega`) —
// the line, then everything under it, 40 ms later; swapping the halves moves nothing.
// ⚠️ APPLE'S BUTTON IS APPLE'S: its words in the phone's language, its colours,
// and on an iPhone only. It has no `disabled`, so `busy` stops touches around it.
// ⚠️ *¿OLVIDASTE TU CONTRASEÑA?* IS WERA'S `5R-h`: it opens WhatsApp to the
// owner, who sets a new password by hand — not a reset. Under *Entrar* only (a
// person creating an account has nothing to forget), and absent on a build
// without his number (`@/lib/supportWhatsapp`).
// ⚠️ NO CHECK CAN SEE THIS SCREEN (ADR-035 §2.11): what it calls is pinned
// behind it (`@/auth/credentials`, `@/auth/oauth`, `@/auth/apple`), and that it
// looks right is the owner's phone.
// ============================================================================
export default function Entrar() {
  const insets = useSafeAreaInsets();
  const { signIn, signUp, signInWithGoogle, appleAvailable, signInWithApple } = useAuth();
  const { cuenta } = useLocalSearchParams<{ cuenta?: string }>();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  // The name's two boxes keep what was typed across a switch of halves.
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [creating, setCreating] = useState(cuenta !== 'tengo');
  // Unticked until she ticks it.
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  // A local, so the null check below still holds inside the tap's callback.
  const supportNumber = SUPPORT_WHATSAPP;

  const surnameBox = useRef<TextInput>(null);
  const emailBox = useRef<TextInput>(null);
  const passwordBox = useRef<TextInput>(null);

  // The message is cleared when the next attempt starts, not on a keystroke: a
  // slow reader must be able to finish it.
  async function attempt(action: () => Promise<string | null>) {
    if (busy) return;
    setBusy(true);
    setProblem(null);
    try {
      setProblem(await action());
    } finally {
      setBusy(false);
    }
  }

  function switchHalf() {
    if (busy) return;
    setProblem(null);
    setCreating(!creating);
  }

  // A failure to open says nothing: the likely one is a second tap on an open page.
  function openAviso() {
    if (busy) return;
    WebBrowser.openBrowserAsync(AVISO_URL).catch(() => {});
  }

  // The password's own key: on *Entrar* it is the button; on *Crear cuenta* the
  // aviso's box still waits under it.
  function passwordDone() {
    if (creating) Keyboard.dismiss();
    else void attempt(() => signIn(email, password));
  }

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Banda
        titulo={creating ? ES.auth.titleSignUp : ES.auth.titleSignIn}
        antetitulo={ES.nombre}
        volver={router.canGoBack() ? { label: ES.hola.volver, onPress: () => !busy && router.back() } : null}
      />
      <Formulario
        contentContainerStyle={{
          paddingHorizontal: SIZE.space * 2,
          paddingTop: SIZE.space * 2,
          paddingBottom: SIZE.space * 2 + insets.bottom,
          gap: SIZE.space,
        }}
      >
        <Llega i={0}>
          <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada }}>{ES.hola.misma}</Text>
        </Llega>
        <Llega i={1} style={{ gap: SIZE.space }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={ES.auth.google}
            disabled={busy}
            onPress={() => void attempt(() => signInWithGoogle())}
            style={{
              minHeight: SIZE.tapTarget,
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: SIZE.rowGap,
              borderRadius: ESQUINA.boton,
              borderWidth: 1,
              borderColor: PALETTE.linea,
              backgroundColor: PALETTE.superficie,
              opacity: busy ? 0.6 : 1,
            }}
          >
            {/* `11.10-i`: Google's own G, in its colours, on the white — its rules (`brand/marcas/README.md`). */}
            <Image source={require('@/marca/google/g.png')} style={{ width: SIZE.tapTarget / 2, height: SIZE.tapTarget / 2 }} accessibilityIgnoresInvertColors />
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.tinta }}>{ES.auth.google}</Text>
          </Pressable>

          {appleAvailable && (
            <View pointerEvents={busy ? 'none' : 'auto'} style={{ opacity: busy ? 0.6 : 1 }}>
              <AppleAuthenticationButton
                buttonType={AppleAuthenticationButtonType.CONTINUE}
                buttonStyle={AppleAuthenticationButtonStyle.BLACK}
                cornerRadius={ESQUINA.boton}
                onPress={() => void attempt(() => signInWithApple())}
                style={{ width: '100%', height: SIZE.tapTarget }}
              />
            </View>
          )}

          <Pressable accessibilityRole="link" disabled={busy} onPress={openAviso} style={{ alignItems: 'center' }}>
            <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada, textAlign: 'center' }}>
              {ES.auth.avisoGoogleLead}
              <Text style={{ textDecorationLine: 'underline', fontWeight: '600', color: PALETTE.tinta }}>
                {ES.auth.aviso}
              </Text>
            </Text>
          </Pressable>

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space, marginTop: SIZE.rowGap }}>
            <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: PALETTE.linea }} />
            <Text style={{ fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>{ES.auth.orEmail}</Text>
            <View style={{ flex: 1, borderTopWidth: 1, borderTopColor: PALETTE.linea }} />
          </View>

          {creating && (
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
            autoComplete={creating ? 'new-password' : 'current-password'}
            secureTextEntry
            mostrable
            returnKeyType={creating ? 'done' : 'go'}
            onSubmitEditing={passwordDone}
            editable={!busy}
          />

          {creating && (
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

          {problem !== null && (
            <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{problem}</Text>
          )}

          <BotonLleno
            variante="principal"
            label={creating ? ES.auth.signUp : ES.auth.signIn}
            busy={busy}
            onPress={() =>
              void attempt(() =>
                creating ? signUp(email, password, firstName, lastName, accepted) : signIn(email, password),
              )
            }
          />

          {/* Under the button it rescues, and only where there is a password to have
              forgotten. A failure to open says nothing, as the aviso's link. */}
          {!creating && supportNumber !== null && (
            <Pressable
              accessibilityRole="button"
              disabled={busy}
              onPress={() => {
                Linking.openURL(forgotPasswordUrl(supportNumber, email)).catch(() => {});
              }}
              style={{ minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}
            >
              <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' }}>
                {ES.auth.forgotPassword}
              </Text>
            </Pressable>
          )}

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={switchHalf}
            style={{ minHeight: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center', opacity: busy ? 0.6 : 1 }}
          >
            <Text style={{ fontSize: SIZE.bodySize, color: PALETTE.tintaApagada, textAlign: 'center' }}>
              {creating ? ES.auth.yaTengo : ES.auth.toSignUp}
              {creating && <Text style={{ fontWeight: '700', color: PALETTE.accion }}>{ES.auth.entrar}</Text>}
            </Text>
          </Pressable>
        </Llega>
      </Formulario>
    </View>
  );
}
