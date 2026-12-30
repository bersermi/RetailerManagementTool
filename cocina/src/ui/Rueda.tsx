import { memo, useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo, Platform, Pressable, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';

import { PALETTE, SIZE } from '@/theme/palette';
import { ESQUINA } from '@/theme/density';
import { Text } from '@/ui/Texto';

// ============================================================================
// A WHEEL — the control a phone uses for an hour or a number: the options in a column, the chosen one in the band at
// the middle. Plan task `10.9o`, the owner's ask of 2026-12-12 (*«Un control más tradicional…»*), as the approved page
// draws it (https://claude.ai/artifact/Kv8evieWUqSFyb48HULx3w, version 3).
//
// ⚠️ DRAWN HERE, NO NATIVE PICKER: neither system's is in a build in the field, and adding one would move the runtime,
// so no phone would get it before a store build. A `ScrollView` that stops on a row (`snapToOffsets`) is the whole of it.
// ⚠️ TWO THINGS ARE SAID, AT TWO MOMENTS: `onCambio` each time another option passes the band, so *Listo* always takes
// what she sees, even tapped while it still turns; `onReposo` once it is still — the only moment a parent may move it,
// because a wheel moved under her finger fights her.
// A tap on an option brings it to the band. A screen reader hears one adjustable control, up and down by one.
// NO CHECK CAN SEE THIS (ADR-035 §2.11): how it turns is the phone's to say.
// ============================================================================

/** The height of one option, and how many are drawn: two above the band and two below. */
export const ALTO_DE_OPCION = 44;
const A_LA_VISTA = 5;
/** How many times over a wheel that goes round draws its options. */
const VUELTAS = 3;
/** How long without a movement is still. */
const QUIETA_MS = 120;
/** How large the name over a wheel grows: past it, *Minutos* beside a wheel of days broke in two in the middle of the word. */
const ENCABEZADO_HASTA = 1.4;
/** How near its row is on it: a phone's pixels do not divide evenly. */
const HOLGURA = 1.5;

export interface OpcionDeRueda {
  readonly texto: string;
  /** Out of what may be chosen now: drawn faint. It can be turned to, and the parent brings the wheel back. */
  readonly cabe?: boolean;
}

/** The wheels side by side, over one band. `titulos` names each when there is more than one. */
export function Ruedas({ titulos = null, children }: { titulos?: readonly { readonly texto: string; readonly ancho: number }[] | null; children: ReactNode }) {
  return (
    <View style={{ gap: 4 }}>
      {titulos !== null && (
        <View style={{ flexDirection: 'row' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {titulos.map((t) => (
            <Text key={t.texto} maxFontSizeMultiplier={ENCABEZADO_HASTA} style={{ flex: t.ancho, textAlign: 'center', fontSize: SIZE.smallSize, color: PALETTE.tintaApagada }}>
              {t.texto}
            </Text>
          ))}
        </View>
      )}
      <View style={{ flexDirection: 'row', height: ALTO_DE_OPCION * A_LA_VISTA }}>
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            top: ALTO_DE_OPCION * ((A_LA_VISTA - 1) / 2),
            height: ALTO_DE_OPCION,
            borderRadius: ESQUINA.campo,
            borderWidth: 1,
            borderColor: PALETTE.accion,
            backgroundColor: PALETTE.accionSuave,
          }}
        />
        {children}
      </View>
    </View>
  );
}

export function Rueda({
  etiqueta,
  opciones,
  indice,
  onCambio,
  onReposo,
  ancho = 1,
  daLaVuelta = false,
}: {
  etiqueta: string;
  opciones: readonly OpcionDeRueda[];
  indice: number;
  onCambio: (indice: number) => void;
  onReposo?: () => void;
  ancho?: number;
  /** After the last comes the first again, as an hour does: 22, 23, 0, 1. */
  daLaVuelta?: boolean;
}) {
  const quieto = useMenosMovimiento();
  const rueda = useRef<ScrollView>(null);
  // ⚠️ ROWS AND OPTIONS: a wheel that goes round draws its options three times over and rests on the middle time, so there
  // is always a whole turn either way. `fila` is a row; `fila % n`, its option.
  const n = opciones.length;
  const vueltas = daLaVuelta ? VUELTAS : 1;
  const enMedio = (i: number) => (daLaVuelta ? n + i : i);
  // Where it starts, once: handed again on a later render, it would pull the wheel back to it.
  const [inicio] = useState(() => ({ x: 0, y: enMedio(indice) * ALTO_DE_OPCION }));
  const enBanda = useRef(enMedio(indice));
  const y = useRef(inicio.y);
  const tocada = useRef(false);
  const moviendo = useRef(false);
  // Where the parent sent it — its first place too: the movement until it arrives is not her choosing.
  const guiada = useRef<number | null>(enMedio(indice));
  const espera = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [reposos, setReposos] = useState(0);
  // What to say when it is still is the last render's: the timer outlives the one that set it.
  const alQuedar = useRef(onReposo);
  useEffect(() => {
    alQuedar.current = onReposo;
  });
  useEffect(
    () => () => {
      if (espera.current !== null) clearTimeout(espera.current);
    },
    [],
  );

  // Once it is still, it stands where the parent says: brought back from what does not fit, by the short way; straightened
  // on its row when a touch stopped it half way; and, where it goes round, back on the middle time, unseen.
  useEffect(() => {
    if (moviendo.current) return;
    const fila = enBanda.current;
    const llevar = (a: number, animated: boolean) => {
      enBanda.current = a;
      guiada.current = a;
      rueda.current?.scrollTo({ y: a * ALTO_DE_OPCION, animated });
    };
    if (fila % n !== indice) {
      let pasos = indice - (fila % n);
      if (daLaVuelta && n / 2 < Math.abs(pasos)) pasos -= Math.sign(pasos) * n;
      const a = fila + pasos;
      return llevar(a >= 0 && a < n * vueltas ? a : daLaVuelta ? n + indice : indice, !quieto);
    }
    if (Math.abs(y.current - fila * ALTO_DE_OPCION) >= HOLGURA) return llevar(fila, !quieto);
    if (daLaVuelta && Math.floor(fila / n) !== 1) llevar(n + indice, false);
  }, [indice, reposos, quieto, n, vueltas, daLaVuelta]);

  const esperar = () => {
    if (espera.current !== null) clearTimeout(espera.current);
    espera.current = setTimeout(() => {
      espera.current = null;
      // A finger resting on it has not let go.
      if (tocada.current) return;
      moviendo.current = false;
      alQuedar.current?.();
      setReposos((r) => r + 1);
    }, QUIETA_MS);
  };

  const alMover = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    y.current = e.nativeEvent.contentOffset.y;
    if (guiada.current !== null) {
      if (Math.abs(y.current - guiada.current * ALTO_DE_OPCION) < HOLGURA) guiada.current = null;
      return;
    }
    moviendo.current = true;
    const fila = Math.min(n * vueltas - 1, Math.max(0, Math.round(y.current / ALTO_DE_OPCION)));
    if (fila !== enBanda.current) {
      enBanda.current = fila;
      onCambio(fila % n);
    }
    esperar();
  };

  const ir = useCallback(
    (fila: number) => {
      if (fila < 0 || fila >= n * vueltas) return;
      guiada.current = null;
      rueda.current?.scrollTo({ y: fila * ALTO_DE_OPCION, animated: !quieto });
    },
    [n, vueltas, quieto],
  );
  const paradas = useMemo(() => Array.from({ length: n * vueltas }, (_, fila) => fila * ALTO_DE_OPCION), [n, vueltas]);

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={etiqueta}
      accessibilityValue={{ text: opciones[indice]?.texto ?? '' }}
      accessibilityActions={[{ name: 'increment' }, { name: 'decrement' }]}
      onAccessibilityAction={(e) => ir(enBanda.current + (e.nativeEvent.actionName === 'increment' ? 1 : -1))}
      style={{ flex: ancho }}
    >
      <ScrollView
        ref={rueda}
        showsVerticalScrollIndicator={false}
        // ⚠️ EACH STOP BY ITS OWN PLACE, never `snapToInterval`: Android cuts the interval to whole pixels, and on a screen
        // where a row is 115.5 of them hour 23 would rest four points off the band.
        snapToOffsets={paradas}
        decelerationRate="fast"
        contentOffset={inicio}
        // ⚠️ A browser passes `contentOffset` over: without this the wheel opened on its first option, whatever she had.
        onLayout={Platform.OS === 'web' ? () => rueda.current?.scrollTo({ y: enBanda.current * ALTO_DE_OPCION, animated: false }) : undefined}
        contentContainerStyle={{ paddingVertical: ALTO_DE_OPCION * ((A_LA_VISTA - 1) / 2) }}
        scrollEventThrottle={16}
        onScroll={alMover}
        onScrollBeginDrag={() => {
          guiada.current = null;
          tocada.current = true;
          moviendo.current = true;
        }}
        onScrollEndDrag={() => {
          tocada.current = false;
          esperar();
        }}
      >
        {paradas.map((_, fila) => {
          const o = opciones[fila % n];
          return <Fila key={fila} fila={fila} texto={o.texto} cabe={o.cabe !== false} on={fila % n === indice} ir={ir} />;
        })}
      </ScrollView>
    </View>
  );
}

/** One option. Drawn again only when something of it changes: a turn of the hours passes a dozen of seventy-two. */
const Fila = memo(function Fila({ fila, texto, cabe, on, ir }: { fila: number; texto: string; cabe: boolean; on: boolean; ir: (fila: number) => void }) {
  return (
    <Pressable onPress={() => ir(fila)} style={{ height: ALTO_DE_OPCION, alignItems: 'center', justifyContent: 'center' }}>
      <Text
        numberOfLines={1}
        maxFontSizeMultiplier={1.3}
        style={{
          fontSize: on ? SIZE.bodySize + 3 : SIZE.bodySize,
          fontWeight: on ? '700' : '400',
          fontVariant: ['tabular-nums'],
          color: on ? PALETTE.accion : PALETTE.tinta,
          opacity: cabe ? (on ? 1 : 0.7) : 0.3,
        }}
      >
        {texto}
      </Text>
    </Pressable>
  );
});

/** Whether the phone asks for less motion: then a wheel jumps to its place. Asked of the system, not of Reanimated — nothing here is animated by it. */
function useMenosMovimiento(): boolean {
  const [menos, setMenos] = useState(false);
  useEffect(() => {
    let viva = true;
    void AccessibilityInfo.isReduceMotionEnabled().then((si) => {
      if (viva) setMenos(si);
    });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setMenos);
    return () => {
      viva = false;
      sub.remove();
    };
  }, []);
  return menos;
}
