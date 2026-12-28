import { Icono } from '@/ui/Icono';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatSlot, nextPickup, minutesUntil, rescued, untilLabel } from '@/api/collection';
import { feedLine, latestSales, type FeedRow } from '@/api/documents';
import {
  useCollectionRequests,
  useDocuments,
  useFreshAfterWrites,
  useFreshPickupsWhenShown,
  useMyRole,
  usePendingRequests,
  useSales,
  useWeekSavings,
} from '@/api/hooks';
import { useRefresh } from '@/offline/useRefresh';
import { Jalar } from '@/ui/Jalar';
import {
  bestSameWeekday,
  historyOf,
  isStreakMilestone,
  lastSevenDays,
  salesStreak,
} from '@/api/sales';
import { showsTakings, takingsLine } from '@/api/today';
import { formatMXN } from '@/format/mxn';
import { bloquesDe, doorsFor, loQueRegistro, type InicioBlock, type InicioDoor } from '@/navigation/inicio';
import { enElMenu } from '@/navigation/menu';
import { useAuth } from '@/auth/AuthProvider';
import { TE_LO_COMPRO, veTeLoCompro } from '@/navigation/pausa';
import { DeadLetterBanner } from '@/offline/DeadLetterBanner';
import { useOnline } from '@/offline/useOnline';
import { useTakingsWithUnsent, useUnsent } from '@/offline/useUnsent';
import { recorrer, useReduceMotion } from '@/lib/movimiento';
import { useRecorridoPorSiSolo } from '@/navigation/useRecorrido';
import { historiaVista, marcarHistoria } from '@/offline/ensenar';
import { InicioAncho } from '@/computadora/InicioAncho';
import { deviceStore, readKey, writeKey } from '@/lib/store';
import { WEEK_SEEN_KEY, lastWeek, offersWeek, weekRange } from '@/api/semana';
import { ES } from '@/strings';
import { useDensity } from '@/theme/DensityProvider';
import { letraNumero } from '@/theme/letra';
import { PALETTE } from '@/theme/palette';
import { useAncha } from '@/theme/useAncha';
import { Hecho } from '@/ui/Hecho';
import { Rotulo } from '@/ui/Rotulo';
import { Texto as Text } from '@/ui/Texto';
import { ESQUINA, letraHasta } from '@/theme/density';
import { OBJETOS, RECIBO, RODILLO, puntosDe, retrasoDeRueda, valoresDe } from '@/theme/mostrador';

// ============================================================================
// INICIO — §2.8's Home row, redrawn by `8g` from the owner's playable page of
// 2026-10-16 (https://claude.ai/artifact/1VsjkoLH1TYznbWvDHc8TG). His words: *"I
// need to increase the engagement with the app … make my Inicio screen more
// 'adictive'"* — and then the hooks he left switched on.
//
// ⚠️⚠️ WHAT IS HERE IS HIS SET AND NOTHING ELSE: the total that ROLLS when a sale
// lands with a `+$45` that floats; *tu mejor viernes*, with confetti when it
// falls; *la racha*, celebrated at 7, 30 and 100 days; option B's three coloured
// doors; *lo último en vivo*; the next Te lo compro pickup; and every other room
// in *Más*. He switched OFF the ring against a normal day, the hour-by-hour
// bars, the line counting what waits for signal, the figures on the doors, the
// estimated profit and the waste trend. ⚠️ *Ahorro en compras* and *Rescatado*
// are his too and join when they can: the first needs a read of the purchase
// history, the second his ruling on what Wera paid (the decisions block).
//
// ⚠️ THE ORDER IS THE TABLE'S, `INICIO_BLOCKS` in `@/navigation/inicio`, read by
// `app/test/inicio.test.ts`: the banner, then *Hoy* — state before anything
// tappable — then the rest.
//
// ⚠️⚠️ `5R-n`, THE OWNER'S RULING OF 2026-11-17: AN EMPLEADO'S INICIO IS HER WORK
// — `bloquesDe` gives her `INICIO_EMPLEADO` (no *Hoy*, no week, no streak, no
// savings), `doorsFor` her doors, and *Lo último* only what she recorded
// (`loQueRegistro`). A role not yet read draws hers. On the screen only: the
// database still answers her login with the store's sales (his ruling).
//
// ⚠️ EVERY NUMBER IS A READ THE APP ALREADY MAKES. The record and the streak are
// Números' six months of days (`useSales`), the figure is `useToday` with the
// sales still on the phone (`useTakingsWithUnsent`, since 2026-10-20), the feed
// is Lo último's documents and the queue's, the pickup is Te lo compro's requests. What has a
// right answer is a pure function in `@/api/sales`, `@/api/documents` and
// `@/api/collection` (`R3`); this file draws and moves.
//
// ⚠️ MOTION IS `transform` AND `opacity` ONLY, ON THE NATIVE DRIVER (§2.11), and
// none of it plays when the phone asks for reduced motion.
//
// ⚠️⚠️ WITH NO SIGNAL (`8g`, 2026-10-20, the offline report's round 3 — the
// owner's *"Do all the fixes"*): *Hoy*'s line and *Lo último*'s card say *Se ve
// cuando haya señal* when they hold nothing to draw, never *Cargando…* or
// *Todavía no hay ventas*; what the phone holds is drawn. The words are
// `takingsLine` and `feedLine`'s. ⚠️ *La racha* is ABSENT until the six months
// are read: today's takings are kept on the phone and the six months are not,
// so offline it counted a long streak as *1 día seguido* (`salesStreak`).
// *Tu semana*'s door, the record bar and the savings band already were absent
// until their reads answered, and say nothing false offline.
// ============================================================================

/** The device's `HH:MM` — the shop's own clock. */
function clockNow(): string {
  const now = new Date();
  return `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
}

/** Is Inicio the screen in front of her? A tab stays mounted behind the others. */
function useFocused(): boolean {
  const [focused, setFocused] = useState(true);
  useFocusEffect(
    useCallback(() => {
      setFocused(true);
      return () => setFocused(false);
    }, []),
  );
  return focused;
}

/**
 * ⚠️ THE LAST VALUE SHE SAW, WHILE INICIO IS BEHIND ANOTHER TAB. A sale rung up
 * on Vender lands while Inicio is mounted but hidden; drawn at once, the total
 * would roll where nobody looks. Held, it rolls the moment she comes back.
 */
function useHeldWhileHidden<T>(value: T, focused: boolean): T {
  const held = useRef(value);
  if (focused) held.current = value;
  return held.current;
}

/** The key under which the last streak celebrated is kept, so a milestone fires once. */
const CELEBRATED_KEY = 'tienda.inicio.racha';
/** What *Rescatado* last showed on this phone, so a new payment drops a coin once. */
const RESCUED_SEEN_KEY = 'tienda.inicio.rescatado';

export default function Inicio() {
  const { scale } = useDensity();
  const refresh = useRefresh();
  // ⚠️ THE TOTAL ROLLS ONLY IF IT IS RE-READ WHEN A SALE LANDS — see the hook.
  useFreshAfterWrites();
  const focused = useFocused();
  useFreshPickupsWhenShown(focused);
  // ⚠️ `8g`, 2026-10-21: a shop in its first days gets *Conoce Wera* by itself, once.
  useRecorridoPorSiSolo(false);
  // ⚠️ `5R-n`: WHICH INICIO — the shop's, or the Empleado's.
  const role = useMyRole();
  const ancha = useAncha();
  const [burst, setBurst] = useState(0);
  const [cheer, setCheer] = useState<string | null>(null);
  const celebrate = useCallback((word: string) => {
    setBurst((n) => n + 1);
    setCheer(word);
  }, []);

  return (
    <View style={{ flex: 1, backgroundColor: PALETTE.fondo }}>
      <ScrollView
        contentContainerStyle={{ padding: scale.space, gap: scale.space }}
        // ⚠️ `8g`, 2026-10-20: PULL DOWN TO REFRESH — the quiet extra, no button
        // (`@/offline/jalar`).
        refreshControl={<Jalar {...refresh} />}
      >
        {/* ⚠️ THE ORDER IS THE TABLE'S AND NOT THIS FILE'S — see the header. */}
        {ancha ? (
          <InicioAncho
            role={role}
            bloque={(block) => <Bloque key={block} block={block} focused={focused} onCelebrate={celebrate} />}
          />
        ) : (
          bloquesDe(role).map((block) => (
            <Bloque key={block} block={block} focused={focused} onCelebrate={celebrate} />
          ))
        )}
      </ScrollView>
      <Confeti burst={burst} />
      <Hecho shown={cheer !== null} word={cheer ?? ''} onDone={() => setCheer(null)} />
    </View>
  );
}

/** One band of the screen. The `switch` is exhaustive by `InicioBlock`. */
function Bloque({
  block,
  focused,
  onCelebrate,
}: {
  block: InicioBlock;
  focused: boolean;
  onCelebrate: (word: string) => void;
}) {
  switch (block) {
    case 'aviso':
      return <DeadLetterBanner />;
    case 'hoy':
      return <Hoy focused={focused} onCelebrate={onCelebrate} />;
    case 'recorrido':
      return <ConoceWera />;
    case 'semana':
      return <SemanaLista />;
    case 'racha':
      return <Racha onCelebrate={onCelebrate} />;
    case 'puertas':
      return <Puertas />;
    case 'ultimo':
      return <Ultimo focused={focused} />;
    case 'ahorros':
      return <Ahorros focused={focused} />;
    case 'recoleccion':
      return <Recoleccion />;
    case 'mas':
      return <Mas />;
  }
}

/**
 * *Hoy* — the takings, the count, and the bar against the best day with today's
 * weekday. ⚠️ THE FIGURE IS WITHHELD RATHER THAN SHRUNK when a row would not
 * read (`@/api/today`), and then nothing rolls.
 */
function Hoy({ focused, onCelebrate }: { focused: boolean; onCelebrate: (word: string) => void }) {
  const { scale } = useDensity();
  const reduce = useReduceMotion();
  // ⚠️ `8g`, 2026-10-20: WITH THE SALES STILL ON THE PHONE — the offline report's
  // C. A sale rung up offline used to leave this at $0.
  const takings = useTakingsWithUnsent();
  const online = useOnline();
  const { sales, today } = useSales();
  const best = bestSameWeekday(sales.days, today);
  const shown = showsTakings(takings);
  const gross = useHeldWhileHidden(shown ? takings.grossCentavos : null, focused);
  const weekday = weekdayOf(today);

  // ⚠️ THE MOMENTS ARE READ ON THE CHANGE, never on the first value: opening the
  // app on a day already past the record is no news.
  const previous = useRef<number | null>(null);
  const [gain, setGain] = useState<{ amount: number; n: number } | null>(null);
  useEffect(() => {
    const before = previous.current;
    previous.current = gross;
    if (gross === null || before === null || gross <= before) return;
    setGain((g) => ({ amount: gross - before, n: (g?.n ?? 0) + 1 }));
    if (best !== null && before <= best && gross > best) onCelebrate(ES.home.record.toast(weekday));
  }, [gross, best, weekday, onCelebrate]);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${ES.home.today} ${gross === null ? ES.home.noFigure : formatMXN(gross)}. ${ES.home.seeNumbers}`}
      onPress={() => router.push('/numeros')}
      style={{
        gap: scale.rowGap / 2,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Rotulo text={ES.home.today} />
        <View style={{ flexDirection: 'row', alignItems: 'center' }}>
          <Text style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.home.seeNumbers}</Text>
          <Icono name="chevron-right" size={scale.iconSize * 0.8} color={PALETTE.accion} />
        </View>
      </View>
      <View>
        {gross === null ? (
          <Text style={{ fontSize: scale.moneySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.home.noFigure}</Text>
        ) : (
          <Rodillo text={formatMXN(gross)} reduce={reduce} />
        )}
        {gain === null || reduce ? null : <Flota key={gain.n} amount={gain.amount} />}
      </View>
      <Text style={{ fontSize: scale.bodySize, color: PALETTE.tintaApagada }}>
        {takingsLine(takings.loading, takings.failed, takings, online)}
      </Text>
      {best === null || gross === null ? null : <Marca gross={gross} best={best} weekday={weekday} reduce={reduce} />}
    </Pressable>
  );
}

function weekdayOf(day: string): string {
  const match = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/.exec(day);
  if (match === null) return '';
  const at = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12));
  return ES.dates.weekdays[at.getUTCDay()] ?? '';
}

/**
 * ⚠️ THE ROLLING TOTAL — each digit a column of 0–9 behind a window one line
 * tall, moved by `translateY` on the native driver. A digit keeps its place by
 * its distance from the RIGHT, so `$999` becoming `$1,004` rolls the units and
 * slides in the thousands rather than re-drawing the lot.
 *
 * ⚠️ `11.6`: THE SCREEN'S ONE BIG NUMBER — Archivo Condensed Bold, its figures in
 * columns, at `numeroSize` (`@/theme/letra`'s `letraNumero`). The window is its
 * line.
 *
 * ⚠️ `11.9`: *EL TOTAL RUEDA* LIKE A REGISTER (`brand/mostrador/movimiento.json`,
 * call 8 on the design page, his yes at `11.5-i`): the units turn first and each
 * place to the left 40 ms after the one to its right (`RODILLO`), each wheel in
 * today's 700 ms. A separator is not a wheel, so it does not count as a place.
 * NO CHECK CAN SEE IT TURN (§2.11): the session's recordings and his look (`R9`).
 */
function Rodillo({ text, reduce }: { text: string; reduce: boolean }) {
  const { scale } = useDensity();
  const { lineHeight: line, ...face } = letraNumero(scale);
  // ⚠️ THE WHEEL IS AS TALL AS THE LETTER THE PHONE DRAWS: at its larger letters a wheel of the
  // written height showed the total cut in half.
  const alto = line * Math.max(1, Math.min(useWindowDimensions().fontScale, letraHasta(scale)));
  const chars = [...text];
  // How many digits sit to the right of each character — its place on the register.
  let digitsToTheRight = chars.filter((ch) => /[0-9]/.test(ch)).length;
  return (
    <View style={{ flexDirection: 'row', height: alto, overflow: 'hidden' }} accessibilityLabel={text}>
      {chars.map((ch, i) => {
        const fromRight = chars.length - i;
        if (/[0-9]/.test(ch)) digitsToTheRight -= 1;
        return /[0-9]/.test(ch) ? (
          <Digito key={`d${fromRight}`} digit={Number(ch)} line={line} alto={alto} place={digitsToTheRight} reduce={reduce} />
        ) : (
          <Text key={`c${fromRight}`} style={{ ...face, lineHeight: line, height: alto, color: PALETTE.tinta }}>
            {ch}
          </Text>
        );
      })}
    </View>
  );
}

const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;

function Digito({ digit, line, alto, place, reduce }: { digit: number; line: number; alto: number; place: number; reduce: boolean }) {
  const { scale } = useDensity();
  const { lineHeight: _line, ...face } = letraNumero(scale);
  const y = useRef(new Animated.Value(-digit * alto)).current;
  // ⚠️ STARTED IN AN EFFECT, NEVER IN A HANDLER — on the native driver that is
  // motion versus silence (`8g`'s Hecho learned it).
  useEffect(() => {
    if (reduce) {
      y.setValue(-digit * alto);
      return;
    }
    const run = Animated.timing(y, {
      toValue: -digit * alto,
      duration: RODILLO.duracion,
      delay: retrasoDeRueda(place),
      easing: Easing.bezier(RODILLO.curva[0], RODILLO.curva[1], RODILLO.curva[2], RODILLO.curva[3]),
      useNativeDriver: true,
    });
    run.start();
    return () => run.stop();
  }, [digit, alto, place, reduce, y]);
  return (
    <View style={{ height: alto, overflow: 'hidden' }}>
      <Animated.View style={{ transform: [{ translateY: y }] }}>
        {DIGITS.map((d) => (
          <Text
            key={d}
            style={{ ...face, lineHeight: line, height: alto, color: PALETTE.tinta }}
          >
            {d}
          </Text>
        ))}
      </Animated.View>
    </View>
  );
}

/** The green `+$45` that rises over the total and fades — once per sale that lands. */
function Flota({ amount }: { amount: number }) {
  const { scale } = useDensity();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(t, { toValue: 1, duration: 1300, easing: Easing.out(Easing.quad), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [t]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        right: 0,
        top: 0,
        paddingHorizontal: scale.rowGap,
        paddingVertical: scale.rowGap / 4,
        borderRadius: ESQUINA.chip,
        backgroundColor: PALETTE.accion,
        opacity: t.interpolate({ inputRange: [0, 0.15, 0.7, 1], outputRange: [0, 1, 1, 0] }),
        transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [scale.space * 1.5, -scale.space] }) }],
      }}
    >
      <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.superficie }}>{`+${formatMXN(amount)}`}</Text>
    </Animated.View>
  );
}

/**
 * *Tu mejor viernes* — a bar that fills towards the record, and the words.
 * ⚠️ THE FILL IS A `translateX` OF A FULL-WIDTH BAR, measured once laid out —
 * width is layout, and §2.11 animates transform and opacity only.
 */
function Marca({ gross, best, weekday, reduce }: { gross: number; best: number; weekday: string; reduce: boolean }) {
  const { scale } = useDensity();
  const [width, setWidth] = useState(0);
  const share = Math.min(1, gross / best);
  const x = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (width === 0) return;
    const to = -width * (1 - share);
    if (reduce) {
      x.setValue(to);
      return;
    }
    const run = Animated.timing(x, { toValue: to, duration: 700, easing: Easing.out(Easing.cubic), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [share, width, reduce, x]);
  const broken = gross > best;
  return (
    <View style={{ gap: scale.rowGap / 2, marginTop: scale.rowGap / 2 }}>
      <View
        onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        style={{ height: scale.rowGap, borderRadius: ESQUINA.marca, overflow: 'hidden', backgroundColor: PALETTE.accionSuave }}
      >
        <Animated.View
          style={{
            height: '100%',
            borderRadius: ESQUINA.marca,
            backgroundColor: broken ? PALETTE.marca : PALETTE.accion,
            // ⚠️ HIDDEN UNTIL MEASURED: a bar drawn full before its width is known
            // would flash the record as already beaten.
            opacity: width === 0 ? 0 : 1,
            transform: [{ translateX: x }],
          }}
        />
      </View>
      <Text style={{ fontSize: scale.smallSize, fontWeight: '600', color: broken ? PALETTE.marca : PALETTE.accion }}>
        {broken
          ? ES.home.record.broken(weekday, formatMXN(best))
          : ES.home.record.best(weekday, formatMXN(best), formatMXN(best - gross))}
      </Text>
    </View>
  );
}

/**
 * *La racha* — days in a row selling with Wera, the last seven drawn, and a
 * celebration at 7, 30 and 100. ⚠️ A MILESTONE FIRES ONCE: the streak last
 * celebrated is kept on the phone, so reopening the app does not cheer again.
 */
/**
 * *Conoce Wera · 1 minuto* — the tutorial, until this phone opens it or closes
 * this card (`8g`, 2026-10-21). ⚠️ THE KEY IS READ ON EVERY RENDER, as
 * *Tu semana*'s is: coming back from the story must take the card away.
 */
function ConoceWera() {
  const { scale } = useDensity();
  const [, closed] = useState(0);
  // ⚠️ `5R-n`: THE STORY OF HER ROLE, and nothing while her role is not read.
  const role = useMyRole();
  // ⚠️ `5R-n`, MEASURED ON THE EMULATOR: Inicio stays mounted behind the story,
  // and the compiler keeps this card from drawing again when the screen does —
  // the card stayed after her story was seen and marked. So it reads its mark
  // again every time Inicio comes back in front.
  useFocusEffect(
    useCallback(() => {
      closed((n) => n + 1);
    }, []),
  );
  if (historiaVista(deviceStore(), role) !== false) return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.rowGap,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/recorrido')}
        style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: scale.rowGap }}
      >
        <View
          style={{
            width: scale.tapTarget,
            height: scale.tapTarget,
            borderRadius: scale.tapTarget / 2,
            backgroundColor: PALETTE.marca,
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icono name="play" size={scale.iconSize} color={PALETTE.superficie} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.recorrido.inicio.title}</Text>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.recorrido.inicio.line}</Text>
        </View>
      </Pressable>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={ES.recorrido.inicio.close}
        onPress={() => {
          marcarHistoria(deviceStore(), role);
          closed((n) => n + 1);
        }}
        style={{ minHeight: scale.tapTarget, minWidth: scale.tapTarget, alignItems: 'center', justifyContent: 'center' }}
      >
        <Icono name="close" size={scale.iconSize} color={PALETTE.tintaApagada} />
      </Pressable>
    </View>
  );
}

/**
 * *Tu semana está lista* — Monday to Wednesday, until this phone opens it.
 * ⚠️ THE SEEN KEY IS READ ON EVERY RENDER, never held from mount: a tab keeps
 * its state, and coming back from the story must take the card away.
 */
function SemanaLista() {
  const { scale } = useDensity();
  const { sales, today } = useSales();
  if (!offersWeek(sales.days, today, readKey(deviceStore(), WEEK_SEEN_KEY))) return null;
  const { from, to } = lastWeek(today);
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push('/semana')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.rowGap,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <View
        style={{
          width: scale.tapTarget,
          height: scale.tapTarget,
          borderRadius: scale.tapTarget / 2,
          backgroundColor: PALETTE.accion,
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icono name="play" size={scale.iconSize} color={PALETTE.superficie} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>{ES.numbers.semana.ready}</Text>
        <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>
          {ES.numbers.semana.readyLine(weekRange(from, to))}
        </Text>
      </View>
    </Pressable>
  );
}

function Racha({ onCelebrate }: { onCelebrate: (word: string) => void }) {
  const { scale } = useDensity();
  // ⚠️ A sale still on the phone keeps the streak too (`8g`, 2026-10-20).
  const takings = useTakingsWithUnsent();
  const { sales, today } = useSales();
  const soldToday = takings.count > 0;
  // ⚠️ `8g`, round 3: `null` until the six months are read — never *1 día
  // seguido* counted off today alone (`salesStreak`).
  const streak = salesStreak(historyOf(sales), today, soldToday);
  const week = lastSevenDays(sales.days, today, soldToday);

  useEffect(() => {
    if (streak === null || !isStreakMilestone(streak)) return;
    const store = deviceStore();
    if (readKey(store, CELEBRATED_KEY) === String(streak)) return;
    writeKey(store, CELEBRATED_KEY, String(streak));
    onCelebrate(ES.home.streak.milestone(streak));
  }, [streak, onCelebrate]);

  if (streak === null || streak === 0) return null;
  return (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.rowGap,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        // ⚠️ `11.6`: a sheet, as every block on Inicio — `banda` is the counter's grey
        // since the header sits on it, and a card in it would have no edge at all.
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Icono name="fire" size={scale.iconSize * 1.2} color={PALETTE.marca} />
      <View style={{ flex: 1 }}>
        <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.marca }}>{ES.home.streak.days(streak)}</Text>
        <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.home.streak.sub}</Text>
      </View>
      <View style={{ flexDirection: 'row', gap: scale.rowGap / 4 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {week.map((sold, i) => (
          <View
            key={i}
            style={{
              width: scale.rowGap,
              height: scale.rowGap * 2,
              borderRadius: ESQUINA.marca,
              backgroundColor: sold ? PALETTE.marca : PALETTE.linea,
              opacity: sold && i < week.length - 1 ? 0.55 : 1,
            }}
          />
        ))}
      </View>
    </View>
  );
}

/** Option B's three coloured doors — each module in its own colour (`8g`). */
function Puertas() {
  const { scale } = useDensity();
  const ground: Readonly<Record<string, string>> = {
    vender: PALETTE.accion,
    comprar: PALETTE.compra,
    desperdicio: PALETTE.desperdicio,
  };
  const role = useMyRole();
  return (
    <View style={{ flexDirection: 'row', gap: scale.rowGap }}>
      {doorsFor('tarjeta', role).map((door) => (
        <Pressable
          key={door.key}
          accessibilityRole="button"
          accessibilityLabel={door.label}
          // ⚠️ `navigate` AND NOT `push` FOR A TAB: pushing would stack a second
          // copy of a screen the bar already owns.
          onPress={() => {
            if (door.route !== null) router.navigate(door.route);
          }}
          style={{
            flex: 1,
            minHeight: scale.rowHeight * 1.4,
            alignItems: 'center',
            justifyContent: 'center',
            gap: scale.rowGap / 2,
            paddingVertical: scale.space,
            borderRadius: ESQUINA.boton,
            backgroundColor: ground[door.key] ?? PALETTE.accion,
          }}
        >
          <Icono name={door.icon} size={scale.iconSize} color={PALETTE.superficie} />
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.superficie }}>
            {door.label}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}

/**
 * *Lo último, en vivo* — the three newest sales; a new one comes out at the top.
 * *Ver todo* opens Lo último itself.
 *
 * ⚠️ `11.9`: IT IS A RECEIPT (`brand/mostrador/objetos.json`'s *recibo*): a white
 * sheet whose foot is torn in teeth (`Dientes`), and a sale she has not seen
 * feeds out at its top as a till prints it — *Sale el recibo* (`Recibo`).
 */
function Ultimo({ focused }: { focused: boolean }) {
  const { scale } = useDensity();
  const ancha = useAncha();
  // ⚠️ `5R-n`: AN EMPLEADO'S ARE THE SALES SHE RANG UP (`loQueRegistro`), and the
  // notes still on her phone are hers already.
  const role = useMyRole();
  const { session } = useAuth();
  const { documents, state } = loQueRegistro(useDocuments('sale'), role, session?.user.id ?? null);
  const online = useOnline();
  // ⚠️ `8g`, 2026-10-20: AND THE SALES STILL ON THE PHONE, deduped by id against
  // what the server answered — the offline report's C. No mark: *Lo último*
  // itself is where *Sin enviar* is said.
  const unsent = useUnsent('sale', documents).documents;
  const rows = useHeldWhileHidden(latestSales([...unsent, ...documents], ancha ? renglonesDeHoy([...unsent, ...documents]) : undefined), focused);
  // ⚠️ Round 3: with no row, the week's read never answered and no signal is
  // *Se ve cuando haya señal* — never *no sales* (`feedLine`).
  const empty = feedLine(rows.length, state, online);
  // ⚠️ WHAT WAS ON SCREEN WHEN IT OPENED DOES NOT MOVE — only a sale that arrives
  // while she is looking, or while Inicio was behind another tab (the rows are held).
  const seen = useRef<Set<string> | null>(null);
  const feed = useRef<Salida>({ vez: 0, filas: 0 });
  if (seen.current === null && rows.length > 0) seen.current = new Set(rows.map((r) => r.id));
  const fresh = seen.current === null ? 0 : rows.filter((r) => !seen.current?.has(r.id)).length;
  if (fresh > 0) {
    for (const r of rows) seen.current?.add(r.id);
    feed.current = { vez: feed.current.vez + 1, filas: fresh };
  }
  return (
    <View>
      <View
        style={{
          padding: scale.space,
          borderTopLeftRadius: ESQUINA.hoja,
          borderTopRightRadius: ESQUINA.hoja,
          backgroundColor: PALETTE.superficie,
        }}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`${ES.documents.title}. ${ES.home.feed.seeAll}`}
          onPress={() => router.push('/documentos')}
          style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', minHeight: scale.tapTarget * 0.75 }}
        >
          <Rotulo text={ES.documents.title} />
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Text style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.accion }}>{ES.home.feed.seeAll}</Text>
            <Icono name="chevron-right" size={scale.iconSize * 0.8} color={PALETTE.accion} />
          </View>
        </Pressable>
        {rows.length === 0 ? (
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{empty}</Text>
        ) : (
          <Recibo rows={rows} salida={feed.current} />
        )}
      </View>
      <Dientes />
    </View>
  );
}

/** The computer's receipt is longer, but only with today's: a row says its hour and never its day. */
function renglonesDeHoy(docs: readonly { readonly at: string }[]): number {
  const hoy = new Date().toDateString();
  const suyas = docs.filter((doc) => new Date(doc.at).toDateString() === hoy).length;
  return Math.max(3, Math.min(7, suyas));
}

/** The receipt's last feed: how many times it has fed, and how many rows came out that time. */
interface Salida {
  readonly vez: number;
  readonly filas: number;
}

/**
 * ⚠️ `11.9`: *SALE EL RECIBO* (`movimiento.json`'s *recibo*, 380 ms). When rows
 * come out, everything under the heading starts that many rows higher, hidden by
 * the box's top edge, and slides down — the newest line printed at the top.
 *
 * ⚠️ A ROW IS ITS OWN HEIGHT, MEASURED. The file's unit is density's `rowHeight`
 * (56, 76 at *Letra grande*), but Lo último's rows are a line of text, about half
 * that; fed by `rowHeight` the second line would come out with the first. So a
 * row is the box's last height over its rows, and `rowHeight` only before any
 * row was measured (the first sale ever, while she looks).
 *
 * ⚠️ ONLY WHERE SHE CAN SEE IT: Lo último sits below *Hoy*, *Racha* and the
 * doors, and at *Letra grande* it starts under the fold (seen on the emulator).
 * A feed waits there, the new line still under the heading's edge, until the
 * box's first row is whole above the tab bar (`measureInWindow`, every 200 ms
 * while one waits), then plays — so it is not spent where nobody looks (the
 * trap `11.8-ii` found on her card).
 *
 * The first frame starts it from above: the box is set that many rows up as the
 * rows are drawn, never after, so a new row never shows in its place for a frame
 * and then jumps. On a phone set to reduce motion the rows are simply there.
 */
function Recibo({ rows, salida }: { rows: readonly FeedRow[]; salida: Salida }) {
  const { scale } = useDensity();
  const reduce = useReduceMotion();
  const { height: screen } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  // Where the screen she can see ends: above the tab bar (`(tabs)/_layout.tsx` sizes it so).
  const pantalla = useRef(screen);
  pantalla.current = screen - scale.tabBarHeight - insets.bottom;
  const box = useRef<View>(null);
  const t = useRef(new Animated.Value(1)).current;
  const fila = useRef<number | null>(null);
  /** The last feed this receipt took, and whether it is set up and not yet played. */
  const taken = useRef(salida.vez);
  const waiting = useRef(false);
  if (salida.vez !== taken.current) {
    taken.current = salida.vez;
    if (!reduce) {
      t.setValue(0);
      waiting.current = true;
    }
  }
  const rowsUp = Math.min(salida.filas, rows.length);
  const row = fila.current ?? scale.rowHeight;

  useEffect(() => {
    if (!waiting.current) return;
    if (reduce) {
      waiting.current = false;
      t.setValue(1);
      return;
    }
    let run: Animated.CompositeAnimation | null = null;
    let poll: ReturnType<typeof setInterval> | null = null;
    const playIfSeen = () => {
      box.current?.measureInWindow((_x, y, _w, h) => {
        // Its first row whole on screen: where the new line comes out.
        const firstRow = Math.min(h, fila.current ?? h);
        if (run !== null || !waiting.current || h === 0 || y < 0 || y + firstRow > pantalla.current) return;
        if (poll !== null) clearInterval(poll);
        waiting.current = false;
        run = recorrer(t, RECIBO);
        run.start();
      });
    };
    playIfSeen();
    poll = setInterval(playIfSeen, 200);
    return () => {
      if (poll !== null) clearInterval(poll);
      // A feed cut short lands — unless the next one is already set up above.
      if (run !== null) {
        run.stop();
        if (!waiting.current) t.setValue(1);
      }
    };
  }, [salida.vez, reduce, t]);

  return (
    <View
      ref={box}
      style={{ overflow: 'hidden' }}
      onLayout={(e) => {
        fila.current = e.nativeEvent.layout.height / rows.length;
      }}
    >
      <Animated.View
        style={{
          transform: [
            {
              translateY: t.interpolate({
                inputRange: [...puntosDe(RECIBO)],
                outputRange: valoresDe(RECIBO, 'translateY').map((v) => v * row * rowsUp),
              }),
            },
          ],
        }}
      >
        {rows.map((r, i) => (
          <Renglon key={r.id} row={r} first={i === 0} />
        ))}
      </Animated.View>
    </View>
  );
}

function Renglon({ row, first }: { row: FeedRow; first: boolean }) {
  const { scale } = useDensity();
  return (
    <View
      style={{
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: scale.rowGap,
        paddingVertical: scale.rowGap / 2,
        borderTopWidth: first ? 0 : 1,
        borderTopColor: PALETTE.linea,
      }}
    >
      <Text unRenglon style={{ flex: 1, fontSize: scale.bodySize, color: PALETTE.tinta }}>
        <Text style={{ color: PALETTE.tintaApagada }}>{`${row.time}  `}</Text>
        {row.title}
      </Text>
      <Text importe style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.tinta }}>
        {row.grossCentavos === null ? ES.home.noFigure : formatMXN(row.grossCentavos)}
      </Text>
    </View>
  );
}

/**
 * ⚠️ `11.9`: THE RECEIPT'S TORN FOOT (`objetos.json`'s *recibo · diente*): a row
 * 6 deep under the sheet, clipped, holding white squares turned 45° with their
 * centres on its top edge, 12 apart — only their lower halves show, as teeth on
 * the counter. As many whole teeth as the width holds, centred, so neither end is
 * cut through a tooth.
 */
function Dientes() {
  const [width, setWidth] = useState(0);
  const { paso, alto } = OBJETOS.diente;
  const lado = paso / Math.SQRT2;
  const n = Math.floor(width / paso);
  const desde = (width - n * paso) / 2;
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      style={{ height: alto, overflow: 'hidden' }}
    >
      {Array.from({ length: n }, (_, i) => (
        <View
          key={i}
          style={{
            position: 'absolute',
            left: desde + i * paso + paso / 2 - lado / 2,
            top: -lado / 2,
            width: lado,
            height: lado,
            backgroundColor: PALETTE.superficie,
            transform: [{ rotate: '45deg' }],
          }}
        />
      ))}
    </View>
  );
}

/**
 * The savings band: *Ahorro en compras* and *Rescatado*, side by side, each
 * drawn only when it has something to say. ⚠️ NEITHER IS DRAWN AT ZERO: a card
 * reading *$0* every Monday morning is noise, and both are there to report
 * something that went well. *Rescatado* is the owner's and the manager's (Te
 * lo compro is theirs; `collection_request` is fenced to them) — ⚠️ and nobody's
 * while Te lo compro is paused (`10.0a`, `@/navigation/pausa`).
 */
function Ahorros({ focused }: { focused: boolean }) {
  const { scale } = useDensity();
  const saved = useWeekSavings();
  const role = useMyRole();
  const { data } = useCollectionRequests();
  const paid = veTeLoCompro(TE_LO_COMPRO, role) && data !== undefined ? rescued(data) : 0;
  const showSaved = saved !== null && saved > 0;
  if (!showSaved && paid <= 0) return null;
  return (
    <View style={{ flexDirection: 'row', gap: scale.rowGap }}>
      {showSaved ? (
        <View style={{ flex: 1, gap: scale.rowGap / 4, padding: scale.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.compraSuave }}>
          <Rotulo text={ES.home.savings.title} ink={PALETTE.compra} />
          <Text importe style={{ fontSize: scale.moneySize * 0.8, fontWeight: '700', color: PALETTE.compra }}>{formatMXN(saved)}</Text>
          <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.home.savings.line}</Text>
        </View>
      ) : null}
      {paid > 0 ? <Rescatado paid={paid} focused={focused} /> : null}
    </View>
  );
}

/**
 * *Rescatado* — what Wera has paid the shop (`8n`, the owner's ruling of
 * 2026-10-17: *"What Wera paid"*), with the jar. ⚠️ A COIN DROPS ONCE PER NEW
 * PAYMENT, on this phone: the amount last shown is kept, and only a larger one,
 * seen while Inicio is in front, drops it. The first sight of the card drops
 * nothing — that would celebrate old news.
 */
function Rescatado({ paid, focused }: { paid: number; focused: boolean }) {
  const { scale } = useDensity();
  const reduce = useReduceMotion();
  const [coin, setCoin] = useState(0);
  useEffect(() => {
    if (!focused) return;
    const store = deviceStore();
    const raw = readKey(store, RESCUED_SEEN_KEY);
    writeKey(store, RESCUED_SEEN_KEY, String(paid));
    if (raw !== null && paid > Number(raw) && !reduce) setCoin((k) => k + 1);
  }, [paid, focused, reduce]);
  const jarWidth = scale.iconSize * 0.9;
  const jarHeight = scale.iconSize * 1.3;
  return (
    <View
      accessible
      accessibilityLabel={`${ES.home.rescued.title}, ${formatMXN(paid)}. ${ES.home.rescued.line}`}
      style={{ flex: 1, gap: scale.rowGap / 4, padding: scale.space, borderRadius: ESQUINA.hoja, backgroundColor: PALETTE.desperdicioSuave }}
    >
      <Rotulo text={ES.home.rescued.title} ink={PALETTE.desperdicio} />
      <View style={{ flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'space-between', gap: scale.rowGap }}>
        <Text importe style={{ flexShrink: 1, fontSize: scale.moneySize * 0.8, fontWeight: '700', color: PALETTE.desperdicio }}>{formatMXN(paid)}</Text>
        <View style={{ width: jarWidth, height: jarHeight }} importantForAccessibility="no-hide-descendants">
          <View
            style={{
              flex: 1,
              overflow: 'hidden',
              borderWidth: 2,
              borderTopWidth: 4,
              borderColor: PALETTE.desperdicio,
              borderTopLeftRadius: jarWidth / 5,
              borderTopRightRadius: jarWidth / 5,
              borderBottomLeftRadius: jarWidth / 3,
              borderBottomRightRadius: jarWidth / 3,
            }}
          >
            <View style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: `${Math.round(jarShare(paid) * 100)}%`, backgroundColor: PALETTE.desperdicio, opacity: 0.55 }} />
          </View>
          {coin > 0 ? <Moneda key={coin} size={jarWidth * 0.7} drop={jarHeight} /> : null}
        </View>
      </View>
      <Text style={{ fontSize: scale.smallSize, color: PALETTE.tintaApagada }}>{ES.home.rescued.line}</Text>
    </View>
  );
}

/**
 * How full the jar is drawn: the amount against the next round step of 1, 2
 * and 5 ($100, $200, $500, $1,000 …), so every payment raises it and it never
 * overflows. Pure arithmetic on centavos.
 */
function jarShare(centavos: number): number {
  const steps = [1, 2, 5] as const;
  let base = 10_000;
  let i = 0;
  while (centavos > base * (steps[i] ?? 1)) {
    i += 1;
    if (i === steps.length) {
      i = 0;
      base *= 10;
    }
  }
  return Math.max(0.12, Math.min(1, centavos / (base * (steps[i] ?? 1))));
}

/** The coin that falls into the jar — transform and opacity on the native driver. */
function Moneda({ size, drop }: { size: number; drop: number }) {
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const run = Animated.timing(t, { toValue: 1, duration: 800, easing: Easing.in(Easing.quad), useNativeDriver: true });
    run.start();
    return () => run.stop();
  }, [t]);
  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: 'absolute',
        left: '50%',
        top: 0,
        width: size,
        height: size,
        marginLeft: -size / 2,
        borderRadius: size / 2,
        borderWidth: 2,
        borderColor: PALETTE.atencionSuave,
        backgroundColor: PALETTE.atencion,
        opacity: t.interpolate({ inputRange: [0, 0.1, 0.85, 1], outputRange: [0, 1, 1, 0] }),
        transform: [{ translateY: t.interpolate({ inputRange: [0, 1], outputRange: [-drop, drop * 0.45] }) }],
      }}
    />
  );
}

/**
 * *Próxima recolección* — only while a Te lo compro pickup is still to come,
 * and only for an owner or a manager (Te lo compro is theirs; `collection_request`
 * answers a cashier with nothing). Tapping it opens Desperdicio. ⚠️ Drawn for
 * nobody while Te lo compro is paused (`10.0a`, `@/navigation/pausa`).
 */
function Recoleccion() {
  const { scale } = useDensity();
  const role = useMyRole();
  const { data } = useCollectionRequests();
  if (!veTeLoCompro(TE_LO_COMPRO, role) || data === undefined) return null;
  const today = isoToday();
  const clock = clockNow();
  const next = nextPickup(data, today, clock);
  if (next === null) return null;
  const minutes = minutesUntil(next.day, next.from, today, clock) ?? 0;
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.navigate('/desperdicio')}
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: scale.rowGap,
        padding: scale.space,
        borderRadius: ESQUINA.hoja,
        borderWidth: 1,
        borderColor: PALETTE.desperdicioSuave,
        backgroundColor: PALETTE.superficie,
      }}
    >
      <Icono name="truck-outline" size={scale.iconSize * 1.2} color={PALETTE.desperdicio} />
      <View style={{ flex: 1, gap: scale.rowGap / 4 }}>
        <Rotulo text={ES.home.pickup.title} ink={PALETTE.desperdicio} />
        <Text style={{ fontSize: scale.bodySize, fontWeight: '700', color: PALETTE.desperdicio }}>
          {ES.home.pickup.line(formatSlot(next.day, next.from, today), untilLabel(minutes))}
        </Text>
      </View>
      <Icono name="chevron-right" size={scale.iconSize} color={PALETTE.desperdicio} />
    </Pressable>
  );
}

function isoToday(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/**
 * *Más* — every other room, three to a row, each with its glyph and its word
 * (C12.1). Solicitudes is the owner's alone and carries the count waiting.
 */
function Mas() {
  const { scale } = useDensity();
  const role = useMyRole();
  const queue = usePendingRequests();
  // ⚠️ `5R-n`: AN EMPLEADO'S *MÁS* IS LO ÚLTIMO AND AJUSTES (`doorsFor`).
  const ancha = useAncha();
  const doors = doorsFor('mas', role)
    .filter((d) => !d.ownerOnly || (role === 'owner' && queue.visible))
    // On a computer the menu at the left is always in view: only what it does not hold is drawn.
    .filter((d) => !ancha || !enElMenu(d.key));
  if (doors.length === 0) return null;
  const rows: (InicioDoor | null)[][] = [];
  for (let i = 0; i < doors.length; i += 3) {
    const row: (InicioDoor | null)[] = doors.slice(i, i + 3);
    while (row.length < 3) row.push(null);
    rows.push(row);
  }
  return (
    <View style={{ gap: scale.rowGap }}>
      <Rotulo text={ES.home.more} />
      {rows.map((row) => (
        <View key={row[0]?.key ?? ''} style={{ flexDirection: 'row', gap: scale.rowGap }}>
          {row.map((door, i) =>
            door === null ? (
              <View key={`hueco-${i}`} style={{ flex: 1 }} />
            ) : (
              <Pressable
                key={door.key}
                accessibilityRole="button"
                accessibilityLabel={door.label}
                onPress={() => {
                  if (door.route !== null) router.push(door.route);
                }}
                style={{
                  flex: 1,
                  minHeight: scale.rowHeight,
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: scale.rowGap / 2,
                  padding: scale.rowGap,
                  borderRadius: ESQUINA.hoja,
                  backgroundColor: PALETTE.superficie,
                }}
              >
                <Icono name={door.icon} size={scale.iconSize} color={PALETTE.tintaApagada} />
                <Text numberOfLines={1} adjustsFontSizeToFit style={{ fontSize: scale.smallSize, fontWeight: '600', color: PALETTE.tinta }}>
                  {door.label}
                </Text>
                {door.key === 'solicitudes' && queue.count > 0 ? <Insignia count={queue.count} /> : null}
              </Pressable>
            ),
          )}
        </View>
      ))}
    </View>
  );
}

/** The count waiting, as a pill — `atencionSuave` under `atencion` (`palette.test.ts`). */
function Insignia({ count }: { count: number }) {
  const { scale } = useDensity();
  return (
    <View
      style={{
        position: 'absolute',
        top: scale.rowGap / 2,
        right: scale.rowGap / 2,
        minWidth: scale.iconSize,
        paddingHorizontal: scale.rowGap / 2,
        borderRadius: ESQUINA.chip,
        backgroundColor: PALETTE.atencionSuave,
        borderWidth: 1,
        borderColor: PALETTE.atencion,
        alignItems: 'center',
      }}
    >
      <Text style={{ fontSize: scale.smallSize, fontWeight: '700', color: PALETTE.atencion }}>{String(count)}</Text>
    </View>
  );
}


/**
 * ⚠️ THE CONFETTI — the record falling, a streak milestone. Pieces in the
 * palette's own colours, each moved by one shared value on the native driver;
 * `burst` changing is what fires it, and nothing plays under reduced motion.
 */
function Confeti({ burst }: { burst: number }) {
  const { scale } = useDensity();
  const reduce = useReduceMotion();
  const t = useRef(new Animated.Value(0)).current;
  const pieces = useRef(
    Array.from({ length: 36 }, (_, i) => ({
      dx: (Math.cos(i * 2.4) * 0.5 + (i % 2 === 0 ? 0.25 : -0.25)) * 340,
      up: 120 + ((i * 37) % 160),
      fall: 420 + ((i * 53) % 260),
      spin: ((i % 5) - 2) * 360,
      color: [PALETTE.accion, PALETTE.compra, PALETTE.desperdicio, PALETTE.marca, PALETTE.atencion][i % 5] ?? PALETTE.accion,
    })),
  ).current;
  const [live, setLive] = useState(false);
  useEffect(() => {
    if (burst === 0 || reduce) return;
    setLive(true);
    t.setValue(0);
    const run = Animated.timing(t, { toValue: 1, duration: 1800, easing: Easing.linear, useNativeDriver: true });
    run.start(({ finished }) => {
      if (finished) setLive(false);
    });
    return () => run.stop();
  }, [burst, reduce, t]);
  if (!live) return null;
  return (
    <View pointerEvents="none" style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, alignItems: 'center' }}>
      {pieces.map((p, i) => (
        <Animated.View
          key={i}
          style={{
            position: 'absolute',
            top: scale.rowHeight * 2,
            width: scale.rowGap,
            height: scale.rowGap / 2,
            borderRadius: ESQUINA.marca,
            backgroundColor: p.color,
            opacity: t.interpolate({ inputRange: [0, 0.8, 1], outputRange: [1, 1, 0] }),
            transform: [
              { translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, p.dx] }) },
              { translateY: t.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, -p.up, p.fall] }) },
              { rotate: t.interpolate({ inputRange: [0, 1], outputRange: ['0deg', `${p.spin}deg`] }) },
            ],
          }}
        />
      ))}
    </View>
  );
}
