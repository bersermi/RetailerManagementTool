import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import * as AppleAuthentication from 'expo-apple-authentication';
import * as WebBrowser from 'expo-web-browser';

import {
  APPLE_PROVIDER,
  appleOutcome,
  appleThrown,
  asksAppleFirst,
  nameToStore,
  type AppleReturn,
} from '@/auth/apple';
import { authErrorKey, authErrorMessage } from '@/auth/errors';
import { FULL_NAME_KEY, checkCredentials, checkSignUp } from '@/auth/credentials';
import { sessionKeyOf, sessionToHold } from '@/auth/held';
import { OAUTH_REDIRECT_URI, oauthOutcome } from '@/auth/oauth';
import { cacheMemory, forgetCache } from '@/api/persist';
import { forgetLastScreen, routeMemory } from '@/navigation/lastScreen';
import { ES } from '@/strings';
import { newNoncePair } from '@/lib/ids';
import { deviceStore, readKey, removeKey } from '@/lib/store';
import { REGRESO_WEB } from '@/lib/navegador';
import { forgetPhotos } from '@/lib/photoStore';
import { SUPABASE_URL, supabase } from '@/lib/supabase';

/** Where `supabase-js` keeps the session on this phone. See `@/auth/held`. */
const SESSION_KEY = sessionKeyOf(SUPABASE_URL);

/** The session as the library last stored it, read now. */
function storedSession(): string | null {
  return readKey(deviceStore(), SESSION_KEY);
}

// ============================================================================
// WHO IS HOLDING THE PHONE. Plan task 5a-iii-a.
//
// One context over `supabase.auth`, in the shape `DensityProvider` already
// established: a provider mounted once in the root layout, a hook, and no
// component anywhere else touching the library directly. The reason is the same
// one §2.11 gives for `src/api/` — a junior who can call `supabase.auth`
// wherever they like will, and then a screen somewhere signs a person out on a
// failed read.
//
// ⚠️ `ready` IS NOT `loading` SPELLED DIFFERENTLY. It answers "has the stored
// session been LOOKED FOR", and it is false for the first frames of every cold
// start, including a signed-in one. See `@/auth/guard`: acting on `!hasSession`
// before it is true is the bug where the app asks a signed-in shopkeeper to log
// in again every morning.
//
// ⚠️ THE SIGN-IN METHODS RETURN A SPANISH STRING OR `null`, NOT AN `AuthError`.
// Handing the error object to the screen is handing the screen a decision about
// English text, and there would then be as many of those decisions as there are
// screens that can fail. `errors.ts` makes it once.
// ============================================================================

interface Auth {
  readonly session: Session | null;
  readonly ready: boolean;
  /** `null` on success, otherwise the Spanish sentence to show. */
  readonly signIn: (email: string, password: string) => Promise<string | null>;
  /**
   * ⚠️ FIVE ARGUMENTS, AND THE LAST THREE ARE WHY THIS IS NOT `signIn`. The
   * name is asked for once, when the account is made, and never again (5b.7);
   * the aviso's checkbox is ticked once, there, too (`5R-d-iii`).
   */
  readonly signUp: (
    email: string,
    password: string,
    firstName: string,
    lastName: string,
    acceptedAviso: boolean,
  ) => Promise<string | null>;
  /**
   * C1.4's other provider (5a-iii-b). ⚠️ `null` ALSO MEANS "THEY CHANGED THEIR
   * MIND" — a cancelled round trip is not a failure and must show no message.
   * See `@/auth/oauth`.
   */
  readonly signInWithGoogle: () => Promise<string | null>;
  /**
   * Whether this phone can show Apple's sheet (`5R-k`). `false` on Android,
   * and `false` until the phone has been asked — so the button appears a
   * moment late on an iPhone and never appears where it cannot work.
   */
  readonly appleAvailable: boolean;
  /** Apple's way in (`5R-k`). `null` is success or a closed sheet, as Google's. */
  readonly signInWithApple: () => Promise<string | null>;
  /**
   * Apple, asked once more, for a deletion (`5R-k`). `null` when there is
   * nothing to ask: no Apple link on this login, or no sheet on this phone.
   * What each answer means for the deletion is `releaseStep`'s, not the caller's.
   */
  readonly askAppleAgain: () => Promise<AppleReturn | null>;
  /**
   * The counter's computer signs in with nobody's account (`0114`), so it can be shown a number.
   * ⚠️ ASKED AGAIN IT IS ANOTHER LOGIN, and what the last one had read here is forgotten; what
   * it left unsent is not (`@/lib/outboxDb.web`).
   */
  readonly signInAsCounter: () => Promise<string | null>;
  readonly signOut: () => Promise<void>;
}

const AuthContext = createContext<Auth>({
  session: null,
  // ⚠️ THE DEFAULT IS `ready: false`, WHICH IS THE HARMLESS ONE. A component
  // rendered outside the provider then shows the splash rather than deciding
  // that nobody is signed in and redirecting them out of their own session.
  ready: false,
  signIn: async () => null,
  signUp: async () => null,
  signInWithGoogle: async () => null,
  appleAvailable: false,
  signInWithApple: async () => null,
  askAppleAgain: async () => null,
  signInAsCounter: async () => null,
  signOut: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [ready, setReady] = useState(false);
  const [appleAvailable, setAppleAvailable] = useState(false);

  // `5R-k`. Asked once. ⚠️ A REJECTION LEAVES IT `false`, which hides a button
  // rather than showing one that cannot work.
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

    // The stored session, read once. ⚠️ `ready` IS SET IN BOTH OUTCOMES,
    // including the failure: a storage read that throws must not leave the app
    // on the splash screen forever, which is a hang with no message.
    //
    // ⚠️⚠️ A `null` HERE IS CHECKED AGAINST THE STORE (`8g`, 2026-10-20). With
    // no signal and a sign-in over an hour old, the library cannot renew it,
    // answers `null` and keeps it stored — and the guard sent her to *Entrar*
    // in her own shop. `sessionToHold` keeps what the library kept.
    void supabase.auth
      .getSession()
      .then(({ data }) => {
        if (!cancelled) setSession(sessionToHold('LOADED', data.session, storedSession()));
      })
      .finally(() => {
        if (!cancelled) setReady(true);
      });

    // Everything after that: sign-in, sign-out, and the token refreshes the
    // `AppState` listener in `@/lib/supabase` drives.
    const { data: sub } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(sessionToHold(event, next, storedSession()));
      setReady(true);
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const checked = checkCredentials(email, password);
    if (!checked.ok) return checked.message;
    const { error } = await supabase.auth.signInWithPassword({
      email: checked.email,
      password: checked.password,
    });
    return error ? authErrorMessage(error) : null;
  }, []);

  // ⚠️⚠️ THE ONE PLACE A PERSON'S NAME ENTERS THIS SYSTEM BY THE EMAIL DOOR
  // (5b.7). `options.data` is written to `raw_user_meta_data` on the new user,
  // under the key GOOGLE'S PROVIDER ALREADY USES — so `5b.8` reads one key for
  // both ways in.
  //
  // ⚠️ THE DEADLINE THIS CLOSES IS AN EVENT, NOT A DATE: the pilot's first
  // email sign-up. Before this line, `signUp` sent an address and a password
  // and nothing else, and a person who created an account then has no name
  // anywhere, cannot be backfilled from anything, and could only be asked
  // through a screen that does not exist yet.
  //
  // ⚠️ AND NOTHING READS IT YET. The display is `5b.8` — a column on
  // `workspace_member`, which is the table another person's phone can read.
  //
  // ⚠️ THE AVISO'S TICK IS CHECKED HERE AND NOT SENT (`5R-d-iii`). No account
  // reaches this call without it, so the account existing is the record. Which
  // version of the aviso a person accepted is not stored, and whether it should
  // be is a question for the lawyer (`5R-l`): storing it is a new item in the
  // aviso's own list of what is kept.
  const signUp = useCallback(
    async (
      email: string,
      password: string,
      firstName: string,
      lastName: string,
      acceptedAviso: boolean,
    ) => {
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
  // ⚠️ THE ROUND TRIP, AND EVERY DECISION IN IT IS IN `@/auth/oauth`. What is
  // left here is the three impure steps: ask supabase-js for the URL, open the
  // browser, hand the code back. Plan task 5a-iii-b.
  //
  // ⚠️ `skipBrowserRedirect` IS `true` BECAUSE THERE IS NO BROWSER TO REDIRECT.
  // supabase-js would otherwise assign `window.location`, which on a phone is
  // whatever a polyfill invented — the sign-in would simply not happen, with no
  // error. We want the URL as a value and we open it ourselves.
  //
  // ⚠️ `openAuthSessionAsync` AND NOT `openBrowserAsync`. The first uses
  // ASWebAuthenticationSession / Custom Tabs, which RESOLVE WITH THE CALLBACK
  // URL and hand control straight back to this app; the second opens a browser
  // and returns immediately, leaving the deep link to find its own way home
  // through the OS. That difference is the whole of "the browser opens and
  // never comes back".
  // ==========================================================================
  const signInWithGoogle = useCallback(async () => {
    try {
      // ⚠️ ON A COMPUTER THE PAGE ITSELF GOES TO GOOGLE AND COMES BACK to `/auth/callback`,
      // where the client reads the code (`@/lib/supabase.web`). No window to be blocked.
      if (REGRESO_WEB !== null) {
        const { error } = await supabase.auth.signInWithOAuth({
          provider: 'google',
          options: { redirectTo: REGRESO_WEB },
        });
        return error ? authErrorMessage(error) : null;
      }
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: { redirectTo: OAUTH_REDIRECT_URI, skipBrowserRedirect: true },
      });
      if (error) return authErrorMessage(error);
      if (!data.url) return ES.auth.errors.googleFailed;

      const outcome = oauthOutcome(await WebBrowser.openAuthSessionAsync(data.url, OAUTH_REDIRECT_URI));
      // They closed it, or backed out of Google's chooser. They know.
      if (outcome.kind === 'cancelled') return null;
      if (outcome.kind === 'failed') {
        // ⚠️ THE DETAIL GOES TO THE CONSOLE AND NEVER TO THE SCREEN — it names
        // a misconfiguration (a missing Redirect URL, the flow type changed),
        // which is a developer's sentence, and the developer is the only person
        // who can act on it.
        console.warn(`[auth] google sign-in failed: ${outcome.detail}`);
        return ES.auth.errors.googleFailed;
      }

      const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(outcome.code);
      return exchangeError ? authErrorMessage(exchangeError) : null;
    } catch (thrown) {
      // ⚠️ THE BROWSER CAN THROW, AND THE COMMON CASE IS THE COMMON ONE HERE
      // TOO: no signal. `authErrorMessage` recognises a dead connection from
      // both shapes it arrives in, and says so in Spanish.
      return authErrorMessage(thrown);
    }
  }, []);

  // ==========================================================================
  // ⚠️ APPLE'S WAY IN, AND EVERY DECISION IN IT IS IN `@/auth/apple`. Plan task
  // `5R-k`. No browser and no callback: the system sheet returns a token Apple
  // signed, and Supabase checks that signature itself.
  //
  // ⚠️ THE NONCE'S HASH GOES TO APPLE AND THE RAW STRING TO SUPABASE. See
  // `newNoncePair`: the other way round is refused, every time.
  //
  // ⚠️⚠️ THE NAME IS WRITTEN HERE OR NOWHERE. Apple sends it on the first
  // sign-in only and Supabase never sees it, so this is the one moment it can
  // reach `raw_user_meta_data` — under the key the email door and Google
  // already use. A failed write is not a failed sign-in: the person is in, and
  // *Ajustes → Tu nombre* is where a missing name is put right.
  // ==========================================================================
  const signInWithApple = useCallback(async () => {
    let asked: AppleReturn;
    let rawNonce = '';
    try {
      const nonce = await newNoncePair();
      rawNonce = nonce.raw;
      asked = appleOutcome(
        await AppleAuthentication.signInAsync({
          requestedScopes: [
            AppleAuthentication.AppleAuthenticationScope.FULL_NAME,
            AppleAuthentication.AppleAuthenticationScope.EMAIL,
          ],
          nonce: nonce.hashed,
        }),
      );
    } catch (thrown) {
      asked = appleThrown(thrown);
    }

    // They closed the sheet. They know.
    if (asked.kind === 'cancelled') return null;
    if (asked.kind === 'failed') {
      // The detail names a build or an account problem: the console's, not hers.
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
        // ⚠️ ONLY A REFUSAL THIS APP HAS A SENTENCE FOR KEEPS IT. Anything else
        // — the provider switched off, a nonce refused — names the button and
        // the way in that still works, as Google's failure does.
        console.warn(`[auth] supabase refused apple's token: ${error.message}`);
        const key = authErrorKey(error);
        return key === 'unknown' ? ES.auth.errors.appleFailed : ES.auth.errors[key];
      }

      const name = nameToStore(asked.fullName, data.user?.user_metadata?.[FULL_NAME_KEY]);
      if (name !== null) {
        const { error: nameError } = await supabase.auth.updateUser({
          data: { [FULL_NAME_KEY]: name },
        });
        if (nameError) console.warn(`[auth] apple's name was not stored: ${nameError.message}`);
      }
      return null;
    } catch (thrown) {
      return authErrorMessage(thrown);
    }
  }, []);

  // ⚠️ THE SAME SHEET, ASKED AGAIN, AND ONLY A DELETION ASKS (`5R-k`). Apple
  // will not be told a person has left without a code that is five minutes
  // old at most, and nothing here keeps one. No scopes and no nonce: the token
  // that comes back is not used, only the code beside it.
  const askAppleAgain = useCallback(async (): Promise<AppleReturn | null> => {
    if (!asksAppleFirst(session?.user, appleAvailable)) return null;
    try {
      return appleOutcome(await AppleAuthentication.signInAsync());
    } catch (thrown) {
      return appleThrown(thrown);
    }
  }, [session, appleAvailable]);

  const signInAsCounter = useCallback(async () => {
    const { error } = await supabase.auth.signInAnonymously();
    if (error) return authErrorMessage(error);
    forgetLastScreen(routeMemory());
    forgetCache(cacheMemory());
    forgetPhotos();
    return null;
  }, []);

  // ⚠️ THE ONLY THING THAT ENDS A SESSION (C1.4). Nothing else in this app may
  // call `supabase.auth.signOut()`, and no failure path may: "nobody logs out
  // at 9 p.m., the phone is simply put down."
  //
  // ⚠️ AND IT FORGETS THE LAST SCREEN (C1.3, 5a-iii-b). Logging out is the one
  // deliberate "I am done" act in this app, and the realistic next person to
  // hold this phone is a different one. A session that merely expired is not
  // this and does not clear it.
  const signOut = useCallback(async () => {
    forgetLastScreen(routeMemory());
    // ⚠️⚠️ AND IT FORGETS THE PERSISTED QUERY CACHE (`6d`). Since that row the
    // phone's disk holds this shop's catalog, its supplier list and what each
    // supplier last charged — and the argument is `forgetLastScreen`'s exactly:
    // the realistic next person to hold this phone is a different one.
    //
    // ⚠️ IT IS HERE AND NOT ON `session === null`, WHICH IS THE WHOLE DESIGN.
    // `onAuthStateChange` nulls the session on a failed token refresh as well
    // as on a log-out, and a failed refresh is what a shop with no signal has
    // all day — clearing there would wipe the offline catalog at the one moment
    // it is the only catalog there is. `@/api/persist` carries the full note.
    // ⚠️ THIS PHONE ONLY (`scope: 'local'`, his ruling of 2026-12-04): one account runs the three apps on all
    // of a person's phones, and the library's default, `global`, ended every one of its sessions at their next
    // renewal — a shopkeeper leaving the neighbours' app at home found Wera Tienda signed out at her counter
    // (`10.5b-vi-c`'s pass measured it). The other phones and apps stay in.
    const { error } = await supabase.auth.signOut({ scope: 'local' });
    // ⚠️⚠️ OFFLINE, WITH A SIGN-IN THAT COULD NOT BE RENEWED, THE LIBRARY
    // REFUSES TO SIGN OUT (`_signOut` returns the renewal's failure and removes
    // nothing) — and since `@/auth/held` keeps that sign-in on screen, *Cerrar
    // sesión* would do nothing at all. So the phone forgets it here: the same
    // removal the library's local sign-out makes, and the server's copy lapses
    // on its own.
    if (error) {
      removeKey(deviceStore(), SESSION_KEY);
      setSession(null);
    }
    // ⚠️ AFTER THE SESSION IS GONE, SINCE 2026-10-20: `forgetCache` now empties
    // the live cache as well, and done while a session was still held, every
    // open screen would read its rows straight back in.
    forgetCache(cacheMemory());
    forgetPhotos();
  }, []);

  const value = useMemo<Auth>(
    () => ({
      session,
      ready,
      signIn,
      signUp,
      signInWithGoogle,
      appleAvailable,
      signInWithApple,
      askAppleAgain,
      signInAsCounter,
      signOut,
    }),
    [
      session,
      ready,
      signIn,
      signUp,
      signInWithGoogle,
      appleAvailable,
      signInWithApple,
      askAppleAgain,
      signInAsCounter,
      signOut,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/** The session in force, and the things that change it. */
export function useAuth(): Auth {
  return useContext(AuthContext);
}
