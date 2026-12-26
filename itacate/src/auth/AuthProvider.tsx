import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session, User } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';

import { retirePushToken } from '@/api/calls';
import { APPLE_PROVIDER, appleOutcome, appleThrown, asksAppleFirst, nameToStore, type AppleReturn } from '@/auth/apple';
import { FULL_NAME_KEY, checkCredentials, checkSignUp } from '@/auth/credentials';
import { authErrorKey, authErrorMessage } from '@/auth/errors';
import { heldSession, sessionKeyOf, sessionToHold } from '@/auth/held';
import { OAUTH_REDIRECT_URI, oauthOutcome } from '@/auth/oauth';
import { entradaDe, guardadoDe, nombrePorEscribir, type Entrada, type Guardado } from '@/auth/sinCuenta';
import { leerToken, olvidarToken } from '@/lib/avisosPush';
import { newNoncePair } from '@/lib/ids';
import { olvidarBoletos } from '@/lib/boletos';
import { deviceStore, readKey, readKeyOrThrow, removeKey } from '@/lib/store';
import { SUPABASE_URL, supabase } from '@/lib/supabase';
import { ES } from '@/strings';

// ============================================================================
// WHO IS HOLDING THE PHONE. Plan tasks `10.5-iii-a` (signing in) and
// `10.5-iii-b` (Apple asked again, for her way out).
//
// ⚠️ WERA'S PROVIDER, FOR THE THREE WAYS IN (`app/src/auth/AuthProvider.tsx`,
// plans `5a-iii-a`, `5a-iii-b`, `5b.7`, `5R-d-iii`, `5R-k` and `8g`, whose notes
// carry every measurement; Wera Cocina's copy is `cocina/src/auth/AuthProvider.tsx`).
// One context over `supabase.auth` and the ONLY module that calls it
// (`test/data-layer.test.ts`), so no screen can sign a person out on a failed
// read. The sign-in methods return a Spanish sentence or `null` — `null` is
// success, AND a closed browser or sheet, which owes no message.
//
// ONE LOGIN ACROSS THE APPS (ADR-035 §2.7): a person who made her account in
// Wera or Wera Cocina signs in here with the same address, Google or Apple, and
// is the same `auth.users` row — the same name, the same businesses, none of
// which this app opens. Each app keeps its own copy of the session, so signing
// in here or out here changes nothing in the other two.
//
// ⚠️ AND APPLE, ASKED AGAIN FOR A DELETION (`askAppleAgain`, `10.5-iii-b`, as
// in the twins): the same sheet, whose fresh code `apple-revoke` spends before
// the account goes.
// ============================================================================

/** Where `supabase-js` keeps the session on this phone. See `@/auth/held`. */
const SESSION_KEY = sessionKeyOf(SUPABASE_URL);

function storedSession(): string | null {
  return readKey(deviceStore(), SESSION_KEY);
}

/**
 * ⚠️ `10.5b-vi-a`: the login this phone holds NOW, read from the store and never from React — a read still on
 * its way when she taps *Cerrar sesión* asks it before it keeps her tickets (`@/api/hooks`' `useApartados`).
 */
export function loginGuardado(): string | null {
  return heldSession(storedSession())?.user.id ?? null;
}

interface Auth {
  readonly session: Session | null;
  /** Has the stored session been LOOKED FOR? False for the first frames of every launch. */
  readonly ready: boolean;
  /** *Empezar*: in with no account and nothing typed (`@/auth/sinCuenta`, `10.9p-ii-a`). */
  readonly empezar: () => Promise<Entrada>;
  readonly signIn: (email: string, password: string) => Promise<string | null>;
  /** The name is asked once, here, and the aviso's box ticked once, here. */
  readonly signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    acceptedAviso: boolean,
  ) => Promise<string | null>;
  readonly signInWithGoogle: () => Promise<string | null>;
  /** Whether this phone can show Apple's sheet: `false` on Android, and until asked. */
  readonly appleAvailable: boolean;
  readonly signInWithApple: () => Promise<string | null>;
  /** `10.9p-ii-b`: her login with no data, saved — the same login, never another. */
  readonly guardarConGoogle: () => Promise<Guardado>;
  readonly guardarConApple: () => Promise<Guardado>;
  readonly guardarConCorreo: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    acceptedAviso: boolean,
  ) => Promise<Guardado>;
  /**
   * Her login read again from the server, for one that was saved while this phone's answer was lost: its token says
   * *no data* for up to an hour. Whether it was read.
   */
  readonly releer: () => Promise<boolean>;
  /**
   * Apple, asked once more, for a deletion (`10.5-iii-b`). `null` when there is
   * nothing to ask: no Apple link on this login, or no sheet on this phone.
   */
  readonly askAppleAgain: () => Promise<AppleReturn | null>;
  readonly signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth>({
  session: null,
  // ⚠️ `ready: false` is the harmless default: outside the provider nothing is
  // decided, rather than a signed-in person being sent to *Entrar*.
  ready: false,
  empezar: async () => ({ kind: 'crear' }),
  signIn: async () => null,
  signUp: async () => null,
  signInWithGoogle: async () => null,
  appleAvailable: false,
  signInWithApple: async () => null,
  guardarConGoogle: async () => ({ kind: 'cancelada' }),
  guardarConApple: async () => ({ kind: 'cancelada' }),
  guardarConCorreo: async () => ({ kind: 'cancelada' }),
  releer: async () => false,
  askAppleAgain: async () => null,
  signOut: async () => {},
});

/** How Google's round trip ended: with whom, closed by her, or why not (`error` null: this app has no word for it). */
type Viaje =
  | { readonly kind: 'bien'; readonly user: User | null }
  | { readonly kind: 'cancelado' }
  | { readonly kind: 'mal'; readonly error: unknown };

/** The three steps of the browser's trip, to sign in and to save alike — `pedir` asks for one or the other's address. */
async function viajeDeGoogle(
  pedir: (options: { redirectTo: string; skipBrowserRedirect: true }) => Promise<{ data: { url?: string | null } | null; error: unknown }>,
): Promise<Viaje> {
  try {
    const { data, error } = await pedir({ redirectTo: OAUTH_REDIRECT_URI, skipBrowserRedirect: true });
    if (error) return { kind: 'mal', error };
    if (!data?.url) return { kind: 'mal', error: null };

    const outcome = oauthOutcome(await WebBrowser.openAuthSessionAsync(data.url, OAUTH_REDIRECT_URI));
    if (outcome.kind === 'cancelled') return { kind: 'cancelado' };
    if (outcome.kind === 'failed') {
      // The detail names a misconfiguration — a developer's sentence.
      console.warn(`[auth] google failed: ${outcome.detail}`);
      return { kind: 'mal', error: outcome.codigo === undefined ? null : { code: outcome.codigo } };
    }
    const { data: dentro, error: exchangeError } = await supabase.auth.exchangeCodeForSession(outcome.code);
    return exchangeError ? { kind: 'mal', error: exchangeError } : { kind: 'bien', user: dentro.user };
  } catch (thrown) {
    return { kind: 'mal', error: thrown };
  }
}

/** Apple's sheet, once, with a nonce of its own: what came back, and the raw half Supabase is given. */
async function hojaDeApple(): Promise<{ readonly asked: AppleReturn; readonly rawNonce: string }> {
  let rawNonce = '';
  try {
    const nonce = await newNoncePair();
    rawNonce = nonce.raw;
    const credential = await AppleAuthentication.signInAsync({
      requestedScopes: [
        AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
        AppleAuthentication.AppleAuthenticationScope.EMAIL,
      ],
      nonce: nonce.hashed,
    });
    return { asked: appleOutcome(credential), rawNonce };
  } catch (thrown) {
    return { asked: appleThrown(thrown), rawNonce };
  }
}

/** A provider's name on the login — a failed write is never a failed way in. `null` writes nothing. */
async function escribirNombre(name: string | null): Promise<void> {
  if (name === null) return;
  try {
    const { error } = await supabase.auth.updateUser({ data: { [FULL_NAME_KEY]: name } });
    if (error) console.warn(`[auth] the provider's name was not stored: ${error.message}`);
  } catch (thrown) {
    console.warn(`[auth] the provider's name was not stored: ${String(thrown)}`);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  // Asked once. A rejection leaves it `false`: a hidden button, never a broken one.
  useEffect(() => {
    let cancelled = false;
    void AppleAuthentication.isAvailableAsync()
      .then((available) => {
        if (!cancelled) setAppleAvailable(available);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    // ⚠️ `ready` IS SET IN BOTH OUTCOMES: a storage read that throws must not
    // leave the app on its first frame for ever. ⚠️ AND A `null` IS CHECKED
    // AGAINST THE STORE — offline, a sign-in over an hour old is kept stored and
    // answered `null` (`@/auth/held`).
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!cancelled) setSession(sessionToHold('LOADED', data.session, storedSession()));
        // `10.9p-ii-b`: a name a link brought whose write failed, written now.
        void escribirNombre(nombrePorEscribir(data.session?.user));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(sessionToHold(event, next, storedSession()));
      setReady(true);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  // ⚠️ `10.9p-ii-a`: A LOGIN WITH NO DATA. ⚠️ NEVER OVER A SIGN-IN THIS PHONE STILL HOLDS: the library would
  // replace it, and one with no data cannot be signed into again — its stamps would be gone.
  const empezar = useCallback(async (): Promise<Entrada> => {
    try {
      // ⚠️ A STORE THAT CANNOT BE READ STOPS HERE: it may be holding one, and she is asked to try again.
      const guardado = heldSession(readKeyOrThrow(deviceStore(), SESSION_KEY));
      if (guardado !== null) {
        setSession(guardado);
        return { kind: 'dentro' };
      }
      const { error } = await supabase.auth.signInAnonymously();
      return entradaDe(error);
    } catch (thrown) {
      return entradaDe(thrown);
    }
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const checked = checkCredentials(email, password);
    if (!checked.ok) return checked.message;
    const { error } = await supabase.auth.signInWithPassword({ email: checked.email, password: checked.password });
    return error ? authErrorMessage(error) : null;
  }, []);

  // ⚠️ THE NAME ENTERS BY THE EMAIL DOOR HERE OR NOWHERE, under the key Google
  // already uses (`FULL_NAME_KEY`). The aviso's tick is checked, not sent: no
  // account reaches this call without it (`5R-d-iii`).
  const signUp = useCallback(
    async (email: string, password: string, firstName: string, lastName: string, acceptedAviso: boolean) => {
      const checked = checkSignUp(email, password, firstName, lastName, acceptedAviso);
      if (!checked.ok) return checked.message;
      const { error } = await supabase.auth.signUp({
        email: checked.email,
        password: checked.password,
        options: { data: { [FULL_NAME_KEY]: checked.fullName } },
      });
      return error ? authErrorMessage(error) : null;
    },
    [],
  );

  // ==========================================================================
  // GOOGLE'S ROUND TRIP — every decision is in `@/auth/oauth`; these are the
  // three impure steps. `skipBrowserRedirect` because there is no browser to
  // redirect; `openAuthSessionAsync` (and never `openBrowserAsync`) because it
  // RESOLVES WITH THE CALLBACK URL and hands control straight back — the other
  // leaves the deep link to find its own way home, which is "the browser opens
  // and never comes back". Android also delivers that URL to the router, which
  // is why `src/app/auth/callback.tsx` exists.
  // ==========================================================================
  const signInWithGoogle = useCallback(async () => {
    const viaje = await viajeDeGoogle((options) => supabase.auth.signInWithOAuth({ provider: 'google', options }));
    if (viaje.kind === 'bien' || viaje.kind === 'cancelado') return null;
    return viaje.error === null ? ES.auth.errors.googleFailed : authErrorMessage(viaje.error);
  }, []);

  // ==========================================================================
  // APPLE'S WAY IN — every decision is in `@/auth/apple`. The system sheet
  // returns a token Apple signed and Supabase checks it. ⚠️ THE NONCE'S HASH
  // GOES TO APPLE AND THE RAW STRING TO SUPABASE (`@/lib/ids`). ⚠️ THE NAME IS
  // WRITTEN HERE OR NOWHERE: Apple sends it on the first sign-in only, and never
  // in the token. A failed write is not a failed sign-in.
  // ==========================================================================
  const signInWithApple = useCallback(async () => {
    const { asked, rawNonce } = await hojaDeApple();
    if (asked.kind === 'cancelled') return null;
    if (asked.kind === 'failed') {
      console.warn(`[auth] apple sign-in failed: ${asked.detail}`);
      return ES.auth.errors.appleFailed;
    }

    try {
      const { data, error } = await supabase.auth.signInWithIdToken({
        provider: APPLE_PROVIDER,
        token: asked.identityToken,
        nonce: rawNonce,
      });
      if (error) {
        // Only a refusal this app has a sentence for keeps it; anything else
        // names the button and the way in that still works.
        console.warn(`[auth] supabase refused apple's token: ${error.message}`);
        const key = authErrorKey(error);
        return key === 'unknown' ? ES.auth.errors.appleFailed : ES.auth.errors[key];
      }
      await escribirNombre(nameToStore(asked.fullName, data.user?.user_metadata?.[FULL_NAME_KEY]));
      return null;
    } catch (thrown) {
      return authErrorMessage(thrown);
    }
  }, []);

  // ==========================================================================
  // ⚠️ `10.9p-ii-b`: SAVING A LOGIN WITH NO DATA — the same login, with a way back into it. Google and Apple are
  // LINKED (`linkIdentity`), her address is WRITTEN ON IT (`updateUser`): the id does not change, so nothing is
  // moved. What each answer means is `@/auth/sinCuenta`'s `guardadoDe`. ⚠️ NEVER A SIGN-IN: that would leave this
  // login behind, and one with no data cannot be come back to. ⚠️ THE NAME IS WRITTEN AFTER A LINK
  // (`nombrePorEscribir`), and again at the next launch if that write failed: the kitchen reads it there.
  // ==========================================================================
  const guardarConGoogle = useCallback(async (): Promise<Guardado> => {
    const viaje = await viajeDeGoogle((options) => supabase.auth.linkIdentity({ provider: 'google', options }));
    if (viaje.kind === 'cancelado') return { kind: 'cancelada' };
    if (viaje.kind === 'mal') return guardadoDe(viaje.error ?? {}, ES.guardar.googleFalla);
    await escribirNombre(nombrePorEscribir(viaje.user));
    return { kind: 'guardada' };
  }, []);

  const guardarConApple = useCallback(async (): Promise<Guardado> => {
    const { asked, rawNonce } = await hojaDeApple();
    if (asked.kind === 'cancelled') return { kind: 'cancelada' };
    if (asked.kind === 'failed') {
      console.warn(`[auth] apple failed: ${asked.detail}`);
      return { kind: 'problema', mensaje: ES.guardar.appleFalla };
    }
    try {
      const { data, error } = await supabase.auth.linkIdentity({
        provider: APPLE_PROVIDER,
        token: asked.identityToken,
        nonce: rawNonce,
      });
      if (error) {
        console.warn(`[auth] supabase refused apple's token: ${error.message}`);
        return guardadoDe(error, ES.guardar.appleFalla);
      }
      await escribirNombre(nameToStore(asked.fullName, data.user?.user_metadata?.[FULL_NAME_KEY]));
      return { kind: 'guardada' };
    } catch (thrown) {
      return guardadoDe(thrown, ES.guardar.appleFalla);
    }
  }, []);

  const guardarConCorreo = useCallback(
    async (email: string, password: string, firstName: string, lastName: string, acceptedAviso: boolean): Promise<Guardado> => {
      const checked = checkSignUp(email, password, firstName, lastName, acceptedAviso);
      if (!checked.ok) return { kind: 'problema', mensaje: checked.message };
      try {
        const { error } = await supabase.auth.updateUser({
          email: checked.email,
          password: checked.password,
          data: { [FULL_NAME_KEY]: checked.fullName },
        });
        if (error) return guardadoDe(error, ES.auth.errors.unknown);
        // Her token still says *no data* until it is renewed; the walls read the login, so a failure waits its hour.
        await supabase.auth.refreshSession().catch(() => {});
        return { kind: 'guardada' };
      } catch (thrown) {
        return guardadoDe(thrown, ES.auth.errors.unknown);
      }
    },
    [],
  );

  const releer = useCallback(async (): Promise<boolean> => {
    try {
      const { data, error } = await supabase.auth.refreshSession();
      return error === null && data.session !== null;
    } catch {
      return false;
    }
  }, []);

  // ⚠️ THE SAME SHEET, ASKED AGAIN, AND ONLY A DELETION ASKS (Wera's `5R-k`).
  // Apple hands back a fresh authorization code, issued to THIS app's bundle id,
  // which `apple-revoke` trades and revokes before the account goes. No nonce
  // and no scopes: nothing here signs anybody in, and the name is not wanted.
  const askAppleAgain = useCallback(async (): Promise<AppleReturn | null> => {
    if (!asksAppleFirst(session?.user, appleAvailable)) return null;
    try {
      return appleOutcome(await AppleAuthentication.signInAsync());
    } catch (thrown) {
      return appleThrown(thrown);
    }
  }, [session, appleAvailable]);

  // ⚠️ THE ONLY THING THAT ENDS A SESSION — no failure path may call it.
  // ⚠️ OFFLINE, WITH A SIGN-IN THAT COULD NOT BE RENEWED, THE LIBRARY REFUSES TO
  // SIGN OUT and removes nothing — and `@/auth/held` keeps that sign-in on
  // screen, so *Cerrar sesión* would do nothing. The phone forgets it here: the
  // same removal the library's local sign-out makes. ⚠️ `10.9j-ii-a` (J1): HER TICKETS KEPT ON
  // THE PHONE GO HERE TOO (`@/lib/boletos` — *all at Cerrar sesión*), first and whatever the
  // library answers, and never on a session that is merely `null`, which a renewal that
  // failed with no signal also is. Her *Ya lo tengo* still waiting stays (`@/lib/cola`): it
  // is sent only while her login is in, as Wera Cocina's handovers are. Nothing else is
  // kept on the phone to forget: this app keeps no query cache on disk, and every key
  // carries the login (`ownersKey`).
  // ⚠️ `10.5c-iii`: AND THIS PHONE STOPS GETTING HER MESSAGES — its token retired (`retire_push_token`)
  // while the session still holds, given 4 seconds; with no signal she leaves anyway, and the next login
  // on this phone takes it from her (`0092`). Forgotten on the phone either way, so the next person's
  // first token replaces nothing of hers. Wera Cocina's sign-out (`10.5b-v-ii`), the same steps — after
  // her tickets, which go first.
  const signOut = useCallback(async () => {
    olvidarBoletos(deviceStore());
    const store = deviceStore();
    const suyo = leerToken(store);
    if (suyo !== null) {
      await Promise.race([
        retirePushToken(suyo.token).catch(() => {}),
        new Promise<void>((resolve) => setTimeout(resolve, 4_000)),
      ]);
      olvidarToken(store);
    }
    try {
      // ⚠️ THIS PHONE ONLY (`scope: 'local'`, his ruling of 2026-12-04): one account runs the three apps on all
      // of a person's phones, and the library's default, `global`, ended every one of its sessions at their next
      // renewal — a shopkeeper leaving the neighbours' app at home found Wera Tienda signed out at her counter
      // (`10.5b-vi-c`'s pass measured it). The other phones and apps stay in.
      const { error } = await supabase.auth.signOut({ scope: 'local' });
      if (error) throw error;
    } catch {
      removeKey(deviceStore(), SESSION_KEY);
      setSession(null);
    } finally {
      // ⚠️ `10.5b-vi-a`: AND AGAIN, NOW THAT THE SESSION IS GONE, whatever the library did — a read that landed
      // while the token was being retired (up to 4 seconds) had kept her tickets again; one landing after this
      // finds no login and keeps nothing.
      olvidarBoletos(deviceStore());
    }
  }, []);

  const value = useMemo<Auth>(
    () => ({
      session,
      ready,
      empezar,
      signIn,
      signUp,
      signInWithGoogle,
      appleAvailable,
      signInWithApple,
      guardarConGoogle,
      guardarConApple,
      guardarConCorreo,
      releer,
      askAppleAgain,
      signOut,
    }),
    [
      session,
      ready,
      empezar,
      signIn,
      signUp,
      signInWithGoogle,
      appleAvailable,
      signInWithApple,
      guardarConGoogle,
      guardarConApple,
      guardarConCorreo,
      releer,
      askAppleAgain,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** The session in force, and the things that change it. */
export function useAuth(): Auth {
  return useContext(AuthContext);
}
