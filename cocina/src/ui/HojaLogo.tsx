import { useMemo, useRef, useState } from 'react';
import { Image, PanResponder, Pressable, ScrollView, View, type NativeTouchEvent } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { acercado, ajustado, fondosDe, lugarInicial, type Fondo, type Lugar } from '@/api/logo';
import type { LogoAbierto } from '@/lib/foto';
import { ES } from '@/strings';
import { letraTitulo } from '@/theme/letra';
import { PALETTE, SIZE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { HOJA_ANCHO } from '@/theme/ventanaAncha';
import { BotonLleno } from '@/ui/BotonLleno';
import { Modal } from '@/ui/Encima';
import { Text } from '@/ui/Texto';

// ============================================================================
// SHE PLACES HER LOGO IN ITS CIRCLE. Card wera-mx/pendientes#21 — *«el ajustador de
// logo sin IA queda aprobado también»*, the owner, 2026-12-25.
//
// One finger moves it, two make it bigger or smaller, and *Más chico* and *Más
// grande* do the same with a tap, for a hand that does not pinch and for a screen
// reader. It opens where most want it (`lugarInicial`): a logo or a sign whole, a
// photo filling the circle, so *Listo* alone is enough.
//
// ⚠️ THE CIRCLE IS THE STORED SQUARE'S, at another size: every place is held in
// squares, never in points (`Lugar`), so what she sees is what `colocarLogo` saves.
// ⚠️ THE FINGERS ARE REACT NATIVE'S OWN (`PanResponder`), not gesture-handler's: a
// `Modal` is its own window on Android, outside that library's root.
// ⚠️ THE CIRCLE TAKES THE ROOM THE REST LEAVES, measured (`onLayout`), never a share of
// the window: with a short phone or big letters the words and buttons take more, and
// when even the smallest circle does not fit, the sheet scrolls — never under her finger.
// ============================================================================

const LADO_MIN = 160;
const LADO_MAX = 340;
const PASO = 1.15;
const PUNTO = 34;

/** Two fingers' middle and how far apart they are; one finger is its own middle. */
function dedos(touches: readonly NativeTouchEvent[]) {
  const [a, b = a] = touches;
  return {
    cuantos: Math.min(touches.length, 2),
    x: (a.pageX + b.pageX) / 2,
    y: (a.pageY + b.pageY) / 2,
    lejos: Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY),
  };
}

export function HojaLogo({
  logo,
  tuColor,
  lugar: antes,
  fondo: fondoAntes,
  onListo,
  onCerrar,
}: {
  logo: LogoAbierto;
  /** Her page's colour, one of what can go behind it. */
  tuColor: string;
  /** Where she left this same picture, when she comes back to it. */
  lugar: Lugar | null;
  /** Which she chose then: her page's colour may be another by now. */
  fondo: Fondo['cual'] | null;
  /** `false` when it could not be made: the sheet stays open and says so. */
  onListo: (lugar: Lugar, fondo: Fondo) => Promise<boolean>;
  onCerrar: () => void;
}) {
  const ancha = useAncha();
  const insets = useSafeAreaInsets();
  const [hueco, setHueco] = useState(0);
  const lado = Math.max(LADO_MIN, Math.min(hueco, LADO_MAX));
  const [moviendo, setMoviendo] = useState(false);
  const { width, height } = logo;

  const [lugar, setLugar] = useState<Lugar>(() => antes ?? lugarInicial(width, height, logo.muestra));
  const fondos = fondosDe(logo.muestra, tuColor);
  const [cual, setCual] = useState(fondoAntes);
  const fondo = fondos.find((f) => f.cual === cual) ?? fondos[0];
  const [ocupado, setOcupado] = useState(false);
  const [fallo, setFallo] = useState(false);
  const ultimo = useRef<ReturnType<typeof dedos> | null>(null);

  const manos = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !ocupado,
        onMoveShouldSetPanResponder: () => !ocupado,
        onPanResponderTerminationRequest: () => false,
        onPanResponderGrant: (event) => {
          ultimo.current = dedos(event.nativeEvent.touches);
          setMoviendo(true);
        },
        onPanResponderEnd: (event) => setMoviendo(event.nativeEvent.touches.length > 0),
        onPanResponderRelease: () => setMoviendo(false),
        onPanResponderTerminate: () => setMoviendo(false),
        onPanResponderMove: (event) => {
          if (event.nativeEvent.touches.length === 0) return;
          const ahora = dedos(event.nativeEvent.touches);
          const previo = ultimo.current;
          ultimo.current = ahora;
          // a finger that came or went moves the middle, not the logo
          if (previo === null || previo.cuantos !== ahora.cuantos) return;
          const por = ahora.cuantos === 2 && previo.lejos > 0 ? ahora.lejos / previo.lejos : 1;
          const dx = (ahora.x - previo.x) / lado;
          const dy = (ahora.y - previo.y) / lado;
          setLugar((l) => {
            const cerca = por === 1 ? l : acercado(l, por, width, height);
            return ajustado({ ...cerca, x: cerca.x + dx, y: cerca.y + dy }, width, height);
          });
        },
      }),
    [ocupado, lado, width, height],
  );

  async function listo() {
    if (ocupado) return;
    setFallo(false);
    setOcupado(true);
    // one frame first, so the wheel is on screen while the square is painted
    await new Promise((resolve) => setTimeout(resolve, 50));
    if (!(await onListo(lugar, fondo))) {
      setFallo(true);
      setOcupado(false);
    }
  }

  const k = (lado / Math.max(width, height)) * lugar.escala;
  const label = { fontSize: SIZE.smallSize, fontWeight: '600', color: PALETTE.tintaApagada } as const;

  return (
    <Modal visible animationType="slide" statusBarTranslucent navigationBarTranslucent onRequestClose={() => !ocupado && onCerrar()}>
      <ScrollView
        style={{ flex: 1, backgroundColor: PALETTE.fondo }}
        scrollEnabled={!moviendo}
        alwaysBounceVertical={false}
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + SIZE.space * 2,
          paddingBottom: insets.bottom + SIZE.space * 2,
          paddingHorizontal: SIZE.space * 2,
          gap: SIZE.space,
          ...(ancha ? { width: '100%', maxWidth: HOJA_ANCHO, alignSelf: 'center' } : null),
        }}
      >
        <Text accessibilityRole="header" style={{ ...letraTitulo(SIZE), color: PALETTE.tinta }}>
          {ES.pagina.acomodar.titulo}
        </Text>
        <Text style={{ fontSize: SIZE.bodySize, lineHeight: 22, color: PALETTE.tinta }}>{ancha ? ES.pagina.acomodar.ayudaMouse : ES.pagina.acomodar.ayuda}</Text>

        <View
          {...manos.panHandlers}
          onLayout={({ nativeEvent: { layout } }) => setHueco(Math.floor(Math.min(layout.width, layout.height)))}
          style={{ flexGrow: 1, minHeight: LADO_MIN, alignItems: 'center', justifyContent: 'center' }}
        >
          {/* out of the flow, so its size never decides the room it is measured from */}
          {hueco > 0 && (
            <View
              accessible
              accessibilityRole="image"
              accessibilityLabel={ES.pagina.acomodar.circulo}
              style={{ position: 'absolute', width: lado, height: lado, borderRadius: lado / 2, overflow: 'hidden', backgroundColor: fondo.hex }}
            >
              <Image
                source={{ uri: logo.uri }}
                resizeMode="stretch"
                fadeDuration={0}
                style={{
                  position: 'absolute',
                  width: width * k,
                  height: height * k,
                  left: lado / 2 + lugar.x * lado - (width * k) / 2,
                  top: lado / 2 + lugar.y * lado - (height * k) / 2,
                }}
              />
            </View>
          )}
        </View>

        <View style={{ flexDirection: 'row', gap: SIZE.space }}>
          <View style={{ flex: 1 }}>
            <BotonLleno label={ES.pagina.acomodar.masChico} onPress={() => !ocupado && setLugar((l) => acercado(l, 1 / PASO, width, height))} />
          </View>
          <View style={{ flex: 1 }}>
            <BotonLleno label={ES.pagina.acomodar.masGrande} onPress={() => !ocupado && setLugar((l) => acercado(l, PASO, width, height))} />
          </View>
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', gap: SIZE.space }}>
          <Text style={[label, { flex: 1 }]}>{ES.pagina.acomodar.fondo}</Text>
          <View accessibilityRole="radiogroup" style={{ flexDirection: 'row' }}>
            {fondos.map((f, i) => (
              <Pressable
                key={f.cual}
                accessibilityRole="radio"
                accessibilityLabel={ES.pagina.acomodar.fondoN(i + 1, fondos.length)}
                accessibilityState={{ checked: f.cual === fondo.cual, disabled: ocupado }}
                disabled={ocupado}
                onPress={() => setCual(f.cual)}
                style={{ width: SIZE.tapTarget, height: SIZE.tapTarget, alignItems: 'center', justifyContent: 'center' }}
              >
                <View
                  style={{
                    width: PUNTO + 8,
                    height: PUNTO + 8,
                    alignItems: 'center',
                    justifyContent: 'center',
                    borderRadius: (PUNTO + 8) / 2,
                    borderWidth: 2,
                    borderColor: f.cual === fondo.cual ? PALETTE.tinta : 'transparent',
                  }}
                >
                  <View style={{ width: PUNTO, height: PUNTO, borderRadius: PUNTO / 2, borderWidth: 1, borderColor: PALETTE.linea, backgroundColor: f.hex }} />
                </View>
              </Pressable>
            ))}
          </View>
        </View>

        {fallo && <Text style={{ fontSize: SIZE.bodySize, fontWeight: '600', color: PALETTE.error }}>{ES.pagina.acomodar.fallo}</Text>}
        <BotonLleno variante="principal" label={ES.pagina.acomodar.listo} busy={ocupado} onPress={() => void listo()} />
        <BotonLleno variante="discreto" label={ES.pagina.acomodar.cancelar} onPress={() => !ocupado && onCerrar()} />
      </ScrollView>
    </Modal>
  );
}
