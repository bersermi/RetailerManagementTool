import { useQueryClient } from '@tanstack/react-query';
import { Stack, router, useNavigationContainerRef, usePathname, useSegments } from 'expo-router';
import { useFonts } from 'expo-font';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef, type ReactNode } from 'react';
import { View } from 'react-native';

import { QueryProvider } from '@/api/QueryProvider';
import { useMembership, useWorkspace, useWorkspaceMembers } from '@/api/hooks';
import { roleOf } from '@/api/members';
import type { Membership } from '@/api/workspace';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { groupOf, redirectFor } from '@/auth/guard';
import { announceArrival, arrivalFor } from '@/auth/llegada';
import {
  readLastScreen,
  rememberLastScreen,
  restoreTarget,
  routeMemory,
} from '@/navigation/lastScreen';
import { paginasQueSeQuedan } from '@/navigation/debajo';
import { cerradaAlEmpleado } from '@/navigation/inicio';
import { start as startConnectivity } from '@/lib/connectivityMonitor';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { holdSplash, releaseSplash } from '@/lib/splash';
import { esperaConElSplash, puedeEsperar, useEstreno } from '@/lib/useEstreno';
import { PILOT_BUILD } from '@/lib/pilotFlag';
import { OfflineSurfaces } from '@/offline/OfflineSurfaces';
import { send as sendReadings, touchedApp } from '@/pilot/recorder';
import { DensityProvider } from '@/theme/DensityProvider';
import { FUENTES } from '@/marca/fuentes';
import { Marco } from '@/navigation/Marco';

// ⚠️ `8g`: the splash waits for the screen she will see (`@/lib/splash`) —
// ⚠️ `5R-n`: and on a build's own first code, first for the newest update
// (`@/lib/estreno`); `holdSplash` then starts when that wait ends.
if (puedeEsperar()) esperaConElSplash();
else holdSplash();

// The root, and it now does four things: it puts C3.18's density scale in reach
// of every screen, it puts the session there too, it puts TanStack Query — the
// only server-state layer this app has (ADR-035 §2.11) — between the two, and it
// hands navigation to the tab shell.
//
// ⚠️ `QueryProvider` IS INSIDE `AuthProvider` AND OUTSIDE EVERYTHING ELSE
// (5b-i). Every query is scoped to whoever holds the session, so the provider
// that knows who that is has to be above it; and `Gate` reads a query, so it has
// to be below it.
//
// ⚠️ THE STACK'S HEADER IS OFF BECAUSE THE TABS CARRY THEIR OWN. A group like
// `(tabs)` is a screen as far as the Stack is concerned, so leaving both on
// stacks two headers — the outer one showing the group's name, which is not a
// word in this app's vocabulary.
//
// ⚠️⚠️ AND AS OF `5b-ii-a` IT DECLARES SCREENS BY NAME — `ajustes`, the app's
// first non-tab surface, and as of `5b-iii-d-1` `solicitudes`, its second. Expo
// Router still discovers every other route from the
// filesystem — a `Stack.Screen` here is how a route is given OPTIONS, not how it
// is registered — and the option is the deliverable: §2.8 fixed Ajustes as a
// SHEET, and `presentation: 'modal'` is the whole of that sentence in code.
// ⚠️ Both are at the root and in no group deliberately: `groupOf()` returns
// `null` for them, which is the one value `redirectFor` leaves a member sitting
// on. ⚠️ Neither is in `RESTORABLE_ROUTES`: C1.3 reopens the screen a person was
// WORKING on, and a modal over Inicio is not that.
export default function RootLayout() {
  // ⚠️ `8g`: THE TITLES' FACE IS LOADED BEFORE ANY SCREEN DRAWS, so no title
  // paints in the system face and jumps. It is a file inside the update, not a
  // download (`@/theme/letra`), so this wait is a few milliseconds, offline too.
  // ⚠️ AND A FAILED LOAD NEVER HOLDS THE APP: on an error the titles fall back
  // to the phone's face and everything else draws. Waiting on `fontsReady`
  // alone would leave a blank screen for ever — a shop that cannot sell
  // because of a title's letters.
  const [fontsReady, fontError] = useFonts(FUENTES);
  if (!fontsReady && fontError === null) return null;
  return (
    <AuthProvider>
      <Estreno>
        <QueryProvider>
          <DensityProvider>
            <Gate />
            <Debajo />
            <Drain />
            {/* ⚠️ THE STACK IS WRAPPED SO THE OFFLINE SURFACES CAN SIT OVER IT
                (5c-iv-a). They are absolutely positioned and `box-none`, so they
                overlay every screen without the screens knowing — which is what
                C10.1's "surfacing on screen changes" needs, and what putting the
                notice inside each screen would have cost: every screen having to
                remember. ⚠️ They are AFTER the Stack deliberately: a sibling
                earlier in the tree renders underneath it. */}
            {/* ⚠️ `onTouchStart` IS §5's AND ONLY ON A PILOT BUILD (plan `5P-a`):
                any finger-down before Vender has drawn means the launch went
                through a person, so it is not a cold open. `undefined` on every
                other build, so this view carries no handler at all. */}
            <View
              style={{ flex: 1 }}
              onTouchStart={PILOT_BUILD === null ? undefined : touchedApp}
            >
              {/* ⚠️ `8g`: DARK ICONS, ALWAYS. Seen by `5R-d-iv-a` on 2026-10-13: with
                  nothing setting it, Android drew the clock and the icons WHITE on
                  Wera's white and cream headers. The app is light only (the owner,
                  2026-09-30), so there is no mode to follow. */}
              <StatusBar style="dark" />
              <Marco>
                <Stack screenOptions={{ headerShown: false }}>
                  {/* ⚠️⚠️ THE SHOP TAKES NO «BACK» GESTURE: it is the same slide as *Cobrar*,
                      *Registrar* and *Tirar*, and the iPhone won (`@/navigation/debajo`). */}
                  <Stack.Screen name="(tabs)" options={{ gestureEnabled: false }} />
                  <Stack.Screen name="ajustes" options={{ presentation: 'modal' }} />
                  <Stack.Screen name="solicitudes" options={{ presentation: 'modal' }} />
                  {/* ⚠️ `5R-t`: *Conoce Wera* moves by swiping, so the iPhone's swipe
                      from the left edge must not close it instead of going back a
                      card. *Saltar* and Android's back still close it. */}
                  <Stack.Screen name="recorrido" options={{ gestureEnabled: false }} />
                  {/* ⚠️ A finger read the cost chart and the iPhone went back (wera-mx/pendientes#236):
                      here «back» starts at the left edge only, as before iOS 26. */}
                  <Stack.Screen name="costos/[id]" options={{ fullScreenGestureEnabled: false }} />
                </Stack>
              </Marco>
              <OfflineSurfaces />
              {/* ⚠️ C11.9's banner is drawn by Inicio itself since `8g` (the owner's
                  Inicio of 2026-10-16): in its flow, pushing the screen down, rather
                  than mounted here and floating over a reserved room. Inicio is a
                  tab and stays mounted, so a dismissal still survives selling for
                  an hour and coming back. */}
            </View>
          </DensityProvider>
        </QueryProvider>
      </Estreno>
    </AuthProvider>
  );
}

/**
 * ⚠️ `5R-n`: NOTHING IS MOUNTED WHILE A FIRST OPEN WAITS FOR THE NEWEST UPDATE
 * (`@/lib/useEstreno`) — the splash covers it, and the welcome's opening must
 * not play, and be spent, under a splash about to reopen the app. Every other
 * launch passes straight through.
 */
function Estreno({ children }: { children: ReactNode }) {
  return useEstreno() ? children : null;
}

// ============================================================================
// ⚠️ THE ONLY PLACE THE APP REDIRECTS ON A SESSION, AND IT DECIDES NOTHING.
// Every rule is in `@/auth/guard`, as a pure function the suite can read;
// what is left here is the effect — read where we are, ask, go. Plan task
// 5a-iii-a.
//
// ⚠️ IT RENDERS NOTHING AND IS NOT A LAYOUT. Redirecting from inside a screen
// means every screen has to remember to; redirecting from the `Stack`'s own
// render is a navigation during a render, which Expo Router warns about. A
// sibling with no output has exactly one job and is mounted for as long as the
// app is.
//
// ⚠️ AND NO CHECK IN THIS REPOSITORY CAN SEE THAT IT WORKS — that is written
// down in `@/auth/guard`'s header and it belongs to `5a-iv`, the phone.
//
// ⚠️ IT NOW DOES C1.3 AS WELL (5a-iii-b), AND THE ORDER OF THE THREE STEPS IS
// THE DESIGN: the guard first, because a signed-out person must not be restored
// anywhere; the restore second, once and only once per launch; the recording
// last, so what is written is where the person actually ended up.
// ============================================================================
function Gate() {
  const { session, ready } = useAuth();
  // ⚠️ A SERVER READ, AND IT IS THE FIRST THING IN THIS APP THAT CAN BE SLOW
  // (5b-i). Until it comes back this is `unknown`, and `redirectFor` moves
  // nobody on an `unknown` — see its own note on why that is not a `none`.
  const membership = useMembership();
  const segments = useSegments();
  const pathname = usePathname();
  const queries = useQueryClient();
  const workspace = useWorkspace();
  // ⚠️ `8g`, 2026-10-21: HER ROLE DECIDES WHERE SHE ARRIVES (`redirectFor`). A
  // roster that cannot be read is not a reason to hold her on the landing:
  // she goes to Vender, the cashier's door, which every role may use.
  const members = useWorkspaceMembers();
  const role = members.isError ? 'staff' : roleOf(members.data, session?.user.id ?? null);
  // ⚠️ `5R-n`: THE ROLE AS THE ROSTER SAID IT, with no guess for a failed read —
  // the rooms an Empleado no longer opens close only on a role READ as hers.
  const readRole = roleOf(members.data, session?.user.id ?? null);

  // ⚠️⚠️ `8g`, 2026-10-21: THE MOMENT SHE BELONGS TO A SHOP, EVERYTHING IS READ
  // AGAIN. Anything read while she had none was read for nobody — the landing's
  // catalog read answered `[]`, and Vender opened empty in a shop of 841 —
  // and a membership that arrives is the one change every read depends on.
  const before = useRef<Membership>(membership);
  useEffect(() => {
    if (before.current === 'none' && membership === 'member') void queries.invalidateQueries();
    before.current = membership;
  }, [membership, queries]);

  // ⚠️ A REF AND NOT STATE, ON PURPOSE. Setting state here would re-render the
  // tree to record a fact nothing draws; the ref is read and written inside the
  // effect only, and it resets when the app is killed — which is exactly the
  // lifetime "once per launch" means.
  const restored = useRef(false);

  useEffect(() => {
    const hasSession = session !== null;

    const group = groupOf(segments);
    const to = redirectFor({ ready, hasSession, membership, group, role, counter: session?.user.is_anonymous === true });
    if (to !== null) {
      // ⚠️ `8g`: LEAVING THE LANDING IS ARRIVING. She goes where her first job
      // is, told why once (`@/auth/llegada`), and no screen of an earlier
      // session on this phone is restored over it.
      if (group === 'onboarding' && membership === 'member') {
        restored.current = true;
        announceArrival(arrivalFor(role, workspace?.displayName ?? null));
      }
      router.replace(to);
      return;
    }
    // ⚠️ `5R-n`, THE OWNER'S RULING OF 2026-11-17: A ROOM HER ROLE DOES NOT OPEN —
    // Números, *Tu semana*, Productos, Proveedores and what opens from them —
    // sends an Empleado to Inicio, however she got there (`cerradaAlEmpleado`).
    if (membership === 'member' && cerradaAlEmpleado(readRole, pathname)) {
      router.replace('/');
      return;
    }
    // ⚠️ `8g`: NOWHERE TO SEND HER, so the screen behind the splash is hers —
    // except the welcome, which lets go once the cow's pictures are in.
    if (ready && pathname !== '/hola') releaseSplash();

    // A member still on the landing is waiting for her role; nothing is
    // restored or recorded from here.
    if (group === 'onboarding') return;

    if (!ready || !hasSession || membership !== 'member') return;

    if (!restored.current) {
      restored.current = true;
      const target = restoreTarget({
        ready,
        hasSession,
        membership,
        alreadyRestored: false,
        stored: readLastScreen(routeMemory()),
        at: pathname,
        enNavegador: EN_NAVEGADOR,
      });
      if (target !== null) {
        router.replace(target);
        return;
      }
    }

    rememberLastScreen(routeMemory(), pathname);
  }, [ready, session, membership, segments, pathname, role, readRole, workspace]);

  return null;
}

/**
 * After every move, takes out what should not be under the screen she sees — `@/navigation/debajo`
 * has the rule and why. ⚠️ THE PAGE SHE SEES KEEPS ITS KEY, so it is not drawn again: emptying the
 * stack before the guard's `replace` would have shown the welcome on the way.
 */
function Debajo() {
  const navigation = useNavigationContainerRef();
  const segments = useSegments();
  const pathname = usePathname();

  useEffect(() => {
    if (!navigation.isReady()) return;
    // Expo Router hangs the app's own stack from a root of one page.
    const root = navigation.getRootState();
    const stack = root?.routes[root.index]?.state;
    if (stack === undefined || stack.type !== 'stack' || stack.key === undefined) return;
    const routes = paginasQueSeQuedan<{ readonly name: string }>(stack.routes);
    if (routes === null) return;
    navigation.dispatch({ type: 'RESET', target: stack.key, payload: { ...stack, index: routes.length - 1, routes } });
  }, [navigation, segments, pathname]);

  return null;
}

// ============================================================================
// ⚠️ THE ONLY PLACE THE QUEUE'S DRAIN IS STARTED, AND IT DECIDES NOTHING.
// Plan task 5c-ii-b-2. Every rule about WHEN a flush runs is in
// `@/api/connectivity` as a pure machine the suite can read, and every native
// call is in `@/lib/connectivityMonitor`; what is left here is a lifetime.
//
// ⚠️ IT RENDERS NOTHING, the same shape as `Gate` above and for the same
// reason: starting the monitor from inside a screen means every screen has to
// remember to, and a sibling with no output has exactly one job and is mounted
// for as long as the app is.
//
// ⚠️⚠️ IT IS GATED ON A SESSION, WHICH IS CORRECTNESS RATHER THAN ECONOMY. A
// drain with no session sends `record_sale` as an anonymous caller, gets
// `PGRST301` — which `@/api/deadletter` classifies transient, correctly, since
// the very next launch fixes it — and then walks the whole retry ladder for
// nothing. There is also nothing in the queue to drain before somebody has
// signed in.
//
// ⚠️ AND NO CHECK IN THIS REPOSITORY CAN SEE THAT IT WORKS, which is `5c-iv`'s
// sentence too: §2.11 keeps rendering, navigation and layout out of scope, so
// the instrument for this mount is the owner's own phone (`R9`).
// ============================================================================
function Drain() {
  const { session } = useAuth();

  useEffect(() => {
    if (session === null) return;
    // §5's readings left waiting by the last launch go up first (plan `5P-a`);
    // a no-op on any build without the pilot flag.
    void sendReadings();
    return startConnectivity();
  }, [session]);

  return null;
}
