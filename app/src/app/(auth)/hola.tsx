import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Image, StyleSheet, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { writePuerta, type Puerta } from '@/auth/puerta';
import { EN_NAVEGADOR } from '@/lib/navegador';
import { releaseSplash } from '@/lib/splash';
import { deviceStore } from '@/lib/store';
import { OPENING_KEY, firstTime } from '@/offline/ensenar';
import { ES } from '@/strings';
import {
  COW_BOX,
  NOD_DEGREES,
  OPENING,
  SQUARE_CORNER,
  SQUARE_SIDE,
  settledScale,
} from '@/theme/apertura';
import { useDensity } from '@/theme/DensityProvider';
import { esLetraEnorme, letraHasta } from '@/theme/density';
import { TITULO } from '@/theme/letra';
import { OXIDO_DE_LA_VACA, PALETTE } from '@/theme/palette';
import { HOJA_ANCHO } from '@/theme/ventana';
import { Puertas } from '@/ui/Puertas';

const VACA_OXIDO = require('@/marca/vaca-oxido.png') as number;
const VACA_CREMA = require('@/marca/vaca-crema.png') as number;

// ============================================================================
// THE FIRST SCREEN — `8g`, the owner's ruling of 2026-10-21: *"We will do the 2
// door version"*, and his note: *"an animation when opening the app for the
// first time with our cow that turns into the logo in the middle of the
// screen."*
//
// Where `@/auth/guard` sends anyone signed out. The two doors (`@/ui/Puertas`)
// and the way back in; the door she picks is kept on the phone
// (`@/auth/puerta`), so the screen after her account is only her half.
//
// ⚠️ THE OPENING PLAYS ONCE PER PHONE (`OPENING_KEY`), and not at all when the
// phone asks for less motion: then, and every later time, the welcome opens
// settled. Its steps and sizes are `@/theme/apertura`'s, which says why the
// first frame is the native splash's and not the density's.
//
// ⚠️ NO CHECK CAN SEE THE MOTION (`R9`): the emulator and his iPhone are the
// instruments. What is pinned is the geometry (`app/test/apertura.test.ts`).
//
// ⚠️⚠️ `5R-n` — WERA COCINA'S TWO FIXES OF 2026-11-07 (`10.5-v-d`, its
// `@/ui/Apertura`), copied here, where the same code had the same defect:
// (1) THE COWS ARE DRAWN AT ONCE (`fadeDuration={0}`) — Android's `Image` fades
// every picture in over 300 ms by default, so the cow faded in as the splash
// faded out and blinked pale (recorded on Wera Cocina's test build, twice);
// (2) SOMETHING ON SCREEN CHANGES EVERY FRAME WHILE THE SPLASH LEAVES (`latido`,
// one invisible point) — on Android expo-splash-screen lets a held screen draw
// only on its next change after `hideAsync`, and with nothing moving until the
// first step the splash left late, over the square. Its opacity moves between
// 0.01 and 0.02 on the cream: never seen, but a change.
// ============================================================================
export default function Hola() {
  const { scale } = useDensity();
  const insets = useSafeAreaInsets();
  const { width, height, fontScale } = useWindowDimensions();
  const letraEnorme = esLetraEnorme(scale, fontScale);

  // ⚠️ ASKED ONCE PER MOUNT: `firstTime` writes as it answers.
  const [plays] = useState(() => firstTime(deviceStore(), OPENING_KEY));
  // ⚠️ THE TWO PICTURES MUST BE IN BEFORE ANYTHING MOVES — measured: the square
  // grew empty while they loaded. Until then the native splash covers her
  // (`@/lib/splash`), so the first frame she sees is the splash's own.
  const [loaded, setLoaded] = useState(0);
  const ready = loaded >= 2;
  const latido = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!ready) return;
    releaseSplash();
    // ⚠️ `5R-n`: every frame until the first step — whatever the phone's motion
    // setting, and on every launch: it is never seen.
    Animated.timing(latido, {
      toValue: 1,
      duration: OPENING.squareFrom,
      easing: Easing.linear,
      useNativeDriver: true,
    }).start();
  }, [ready, latido]);

  const square = useRef(new Animated.Value(plays ? 0 : 1)).current;
  const cream = useRef(new Animated.Value(plays ? 0 : 1)).current;
  const nod = useRef(new Animated.Value(0)).current;
  const rise = useRef(new Animated.Value(plays ? 0 : 1)).current;
  const doors = useRef(new Animated.Value(plays ? 0 : 1)).current;

  // The logo settles at the density's seal size, a third of the way down.
  const settled = scale.selloSize;
  // ⚠️ With the largest letters it settles higher and the doors are wider: on a short phone the
  // green door covered the name (the board's 234).
  const alto = height * 0.24;
  const restY = insets.top + (letraEnorme ? Math.min(alto, settled / 2 + Math.max(scale.space, alto - settled / 2 - scale.space * 4)) : alto);
  const climb = restY - height / 2;

  useEffect(() => {
    if (!plays || !ready) return;
    let run: Animated.CompositeAnimation | null = null;
    let cancelled = false;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (cancelled) return;
        if (reduce) {
          for (const v of [square, cream, rise, doors]) v.setValue(1);
          return;
        }
        const native = { useNativeDriver: true } as const;
        run = Animated.parallel([
          Animated.timing(square, {
            toValue: 1,
            delay: OPENING.squareFrom,
            duration: OPENING.squareFor,
            easing: Easing.bezier(0.34, 1.56, 0.64, 1),
            ...native,
          }),
          Animated.timing(cream, {
            toValue: 1,
            delay: OPENING.creamFrom,
            duration: OPENING.creamFor,
            easing: Easing.out(Easing.quad),
            ...native,
          }),
          Animated.sequence([
            Animated.delay(OPENING.nodFrom),
            Animated.timing(nod, { toValue: NOD_DEGREES, duration: OPENING.nodFor / 3, ...native }),
            Animated.timing(nod, { toValue: -NOD_DEGREES / 2, duration: OPENING.nodFor / 3, ...native }),
            Animated.timing(nod, { toValue: 0, duration: OPENING.nodFor / 3, ...native }),
          ]),
          Animated.timing(rise, {
            toValue: 1,
            delay: OPENING.riseFrom,
            duration: OPENING.riseFor,
            easing: Easing.bezier(0.2, 0.8, 0.2, 1),
            ...native,
          }),
          Animated.timing(doors, {
            toValue: 1,
            delay: OPENING.doorsFrom,
            duration: OPENING.doorsFor,
            easing: Easing.bezier(0.2, 0.8, 0.2, 1),
            ...native,
          }),
        ]);
        run.start();
      });
    return () => {
      cancelled = true;
      run?.stop();
    };
  }, [plays, ready, square, cream, nod, rise, doors]);

  function go(puerta: Puerta | null) {
    writePuerta(deviceStore(), puerta);
    router.push(puerta === null ? '/entrar' : { pathname: '/entrar', params: { puerta } });
  }

  const step = scale.space + scale.rowGap;

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <Animated.View
        pointerEvents="none"
        accessible={false}
        style={{
          position: 'absolute',
          left: 0,
          top: 0,
          // ⚠️ ONE PIXEL, not a size a person looks at (`R6`): it is never seen.
          width: StyleSheet.hairlineWidth,
          height: StyleSheet.hairlineWidth,
          backgroundColor: PALETTE.tinta,
          opacity: latido.interpolate({ inputRange: [0, 1], outputRange: [0.01, 0.02] }),
        }}
      />
      <Animated.View
        style={{
          position: 'absolute',
          left: width / 2 - SQUARE_SIDE / 2,
          top: height / 2 - SQUARE_SIDE / 2,
          width: SQUARE_SIDE,
          height: SQUARE_SIDE,
          transform: [
            { translateY: rise.interpolate({ inputRange: [0, 1], outputRange: [0, climb] }) },
            { scale: rise.interpolate({ inputRange: [0, 1], outputRange: [1, settledScale(settled)] }) },
            { rotate: nod.interpolate({ inputRange: [-90, 90], outputRange: ['-90deg', '90deg'] }) },
          ],
        }}
      >
        <Animated.View
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderRadius: SQUARE_SIDE * SQUARE_CORNER,
            backgroundColor: OXIDO_DE_LA_VACA,
            opacity: square.interpolate({ inputRange: [0, 0.4], outputRange: [0, 1], extrapolate: 'clamp' }),
            transform: [{ scale: square.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }],
          }}
        />
        {[VACA_OXIDO, VACA_CREMA].map((source, i) => (
          <Animated.View
            key={i}
            style={{
              position: 'absolute',
              left: (SQUARE_SIDE - COW_BOX) / 2,
              top: (SQUARE_SIDE - COW_BOX) / 2,
              width: COW_BOX,
              height: COW_BOX,
              opacity: i === 0 ? cream.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) : cream,
            }}
          >
            <Image
              source={source}
              fadeDuration={0}
              onLoad={() => setLoaded((n) => n + 1)}
              onError={() => setLoaded((n) => n + 1)}
              style={{ width: COW_BOX, height: COW_BOX }}
              accessibilityIgnoresInvertColors
            />
          </Animated.View>
        ))}
      </Animated.View>

      <Animated.Text
        accessibilityRole="header"
        // On one line and smaller where it does not fit: on two, the first door covered the second.
        maxFontSizeMultiplier={letraHasta(scale)}
        numberOfLines={1}
        adjustsFontSizeToFit
        style={{
          position: 'absolute',
          left: scale.space,
          right: scale.space,
          top: restY + settled / 2 + scale.space,
          textAlign: 'center',
          fontSize: scale.titleSize + scale.space,
          ...TITULO,
          color: PALETTE.tinta,
          opacity: doors,
          transform: [{ translateY: doors.interpolate({ inputRange: [0, 1], outputRange: [scale.rowGap, 0] }) }],
        }}
      >
        {ES.hola.name}
      </Animated.Text>

      <Animated.View
        style={{
          position: 'absolute',
          left: letraEnorme ? scale.space : step * 1.5,
          right: letraEnorme ? scale.space : step * 1.5,
          bottom: insets.bottom + (letraEnorme ? step : step * 2),
          opacity: doors,
          transform: [{ translateY: doors.interpolate({ inputRange: [0, 1], outputRange: [step, 0] }) }],
        }}
      >
        {/* In a wide window the doors keep a sheet's width; a phone's screen is narrower than it. */}
        <View style={EN_NAVEGADOR ? { width: '100%', maxWidth: HOJA_ANCHO, alignSelf: 'center' } : null}>
          <Puertas
            onAbrir={() => go('abrir')}
            onInvitada={() => go('invitada')}
            onEntrar={() => go(null)}
            onMostrador={EN_NAVEGADOR ? () => router.push('/mostrador') : null}
          />
        </View>
      </Animated.View>
    </View>
  );
}
