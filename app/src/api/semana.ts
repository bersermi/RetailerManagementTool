// ============================================================================
// TU SEMANA — on Mondays, last week as four cards she swipes. Plan task `8g`,
// round 4 of Números, the owner's rulings of 2026-10-20 over the canvas
// (*Números · tu semana*): the centre first, then *"Tu semana on Mondays. It
// goes last because it's the only part that adds something to Inicio"* — and
// *"Let's do."*
//
// Four cards, the canvas's: what she sold against the week before, her
// strongest day, the week's star, and *para esta semana*.
//
// ⚠️⚠️ THE FOURTH CARD IS NOT THE CANVAS'S. It drew *"Pídele uno menos a Bimbo
// el lunes"* — and the ruling of the same day put tips about a supplier or an
// order quantity out: *tips only about her own patterns*. So it says what was
// thrown away and what to do about it in her own shop, or that nothing was.
//
// ⚠️ EVERYTHING IS READ OFF WHAT NÚMEROS ALREADY READS — the six-month sales
// read, the hours' four weeks of sale headers — and one week of write-offs
// spelled exactly as the month spells them, so no new read needs a contract.
// ============================================================================

import { SCALE, parseDecimal } from '@tienda/money';

import { isoDay, type CatalogEntry, type UnitFactors } from '@/api/catalog';
import type { Online } from '@/api/connectivity';
import { shownAmount } from '@/api/documents';
import { daysBefore, standing, type ReversalRow, type SaleHead, type WasteHead } from '@/api/month';
import { bucketOf, dayTotals, reportOf, type SalesState, type SoldDay } from '@/api/sales';
import { isWasteReason, reasonLabel, type WasteReason } from '@/api/waste';
import { waitsForSignal } from '@/offline/senal';
import { ES } from '@/strings';

/** Which days of the week Inicio offers the story: Monday to Wednesday. */
export const WEEK_OFFERED_DAYS = 3;

/** The device-store key holding the Monday of the last week she opened. */
export const WEEK_SEEN_KEY = 'tienda.inicio.semana';

/** The Monday a day's week starts on. */
export function mondayOf(day: string): string {
  return bucketOf(day, 'semana');
}

/** Last week, Monday to Sunday, as `YYYY-MM-DD`. */
export function lastWeek(today: string): { readonly from: string; readonly to: string } {
  const from = daysBefore(mondayOf(today), 7);
  return { from, to: daysBefore(from, -6) };
}

/**
 * Whether Inicio offers the story today: Monday to Wednesday, last week sold
 * something, and this phone has not opened this week's yet.
 */
export function offersWeek(days: readonly SoldDay[], today: string, seen: string | null): boolean {
  const monday = mondayOf(today);
  if (seen === monday) return false;
  if (today > daysBefore(monday, -(WEEK_OFFERED_DAYS - 1))) return false;
  const { from, to } = lastWeek(today);
  for (const [day, centavos] of dayTotals(days)) if (day >= from && day <= to && centavos > 0) return true;
  return false;
}

export interface WeekStory {
  readonly from: string;
  readonly to: string;
  readonly centavos: number;
  /** Against the week before, or `null` when the shop was not selling then. */
  readonly compare: number | null;
  readonly best: {
    readonly day: string;
    readonly centavos: number;
    /** Sales that day, or `null` when the hours' read did not reach it. */
    readonly sales: number | null;
    /** The best of that weekday since her first sale (and not her first). */
    readonly record: boolean;
  };
  /** What brought in the most: its name, how much of it, in its own unit. */
  readonly star: { readonly id: string; readonly name: string; readonly quantity: string } | null;
  /** What was thrown away most often, or `null` when nothing was. */
  readonly thrown: { readonly name: string; readonly quantity: string; readonly reason: WasteReason | null } | null;
}

/**
 * Last week's story. `null` when last week sold nothing — Inicio never offers it then.
 *
 * ⚠️ THE STAR IS BY MONEY, the hours' rule: *ten la tienda lista* is about what
 * walks out, and a hundred chicles are not the week's news.
 */
export function weekStory(
  days: readonly SoldDay[],
  sales: readonly SaleHead[] | null,
  waste: { readonly rows: readonly WasteHead[]; readonly reversals: readonly ReversalRow[] } | null,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
  today: string,
): WeekStory | null {
  const { from, to } = lastWeek(today);
  const before = daysBefore(from, 7);
  const totals = dayTotals(days);
  let centavos = 0;
  let previous = 0;
  let first: string | null = null;
  let best: { day: string; centavos: number } | null = null;
  for (const [day, c] of totals) {
    if (c > 0 && (first === null || day < first)) first = day;
    if (day >= from && day <= to) {
      centavos += c;
      if (c > 0 && (best === null || c > best.centavos)) best = { day, centavos: c };
    } else if (day >= before && day < from) previous += c;
  }
  if (best === null || centavos <= 0) return null;
  const bestDay = best.day;
  const bestDow = new Date(`${bestDay}T00:00:00Z`).getUTCDay();
  let earlier = 0;
  let record = true;
  for (const [day, c] of totals) {
    if (day >= bestDay || c <= 0 || new Date(`${day}T00:00:00Z`).getUTCDay() !== bestDow) continue;
    earlier += 1;
    if (c >= best.centavos) record = false;
  }
  let count: number | null = null;
  if (sales !== null) {
    count = 0;
    for (const sale of standing(sales, [])) if (isoDay(new Date(sale.occurred_at)) === bestDay) count += 1;
    if (count === 0) count = null;
  }
  const top = reportOf(days, 'semana', from, 'producto', entries, factors).rows[0];
  return {
    from,
    to,
    centavos,
    compare: first !== null && first <= before ? centavos - previous : null,
    best: { day: bestDay, centavos: best.centavos, sales: count, record: record && earlier > 0 },
    star: top === undefined ? null : { id: top.key, name: top.name, quantity: spoken(top.quantity) },
    thrown: thrownOf(waste, entries, factors),
  };
}

/**
 * Whether the story waits for a signal before it has anything to show: the six
 * months not read, and no signal to read them with. `8g`, 2026-10-20, round 3.
 *
 * ⚠️ `unknown` ONLY. `unreadable` is an answer that came back, and a story
 * over `nothing` is `null` for a reason a signal would not change.
 */
export function weekWaits(state: SalesState, online: Online): boolean {
  return waitsForSignal(online, state !== 'unknown');
}

/**
 * The fourth card's two lines — what was thrown away and what to do, or that
 * nothing was.
 *
 * ⚠️⚠️ `8g`, 2026-10-20, THE OFFLINE REPORT'S ROUND 3 (the owner's *"Do all the
 * fixes"*). `thrown` is `null` both for a week with no write-off and for a
 * week's write-offs that were never read, and offline the card said *No se tiró
 * nada* about a week nobody had asked. `wasteKnown` is whether the read
 * answered; with no answer and no signal it is `ES.offline.whenSignal` and no
 * tip. ⚠️ ONLINE IT IS WHAT IT WAS, the brief's rule for this round: a read in
 * flight or failed still says *No se tiró nada* — reported to the owner.
 */
export function thrownWords(
  thrown: WeekStory['thrown'],
  wasteKnown: boolean,
  online: Online,
): { readonly big: string; readonly tip: string } {
  if (thrown !== null) {
    return { big: ES.numbers.semana.thrownBig(thrown.quantity, thrown.name), tip: ES.numbers.semana.thrownTip(thrown.reason) };
  }
  if (waitsForSignal(online, wasteKnown)) return { big: ES.offline.whenSignal, tip: '' };
  return { big: ES.numbers.semana.nothingThrown, tip: ES.numbers.semana.nothingTip };
}

/** The product written off most often last week, said in its own unit. */
function thrownOf(
  waste: { readonly rows: readonly WasteHead[]; readonly reversals: readonly ReversalRow[] } | null,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
): WeekStory['thrown'] {
  const one = thrownProducts(waste, entries, factors)?.[0];
  if (one === undefined) return null;
  return { name: one.name, quantity: one.quantity, reason: one.reason };
}

/** One product of what was thrown away: how often, how much, and its commonest cause. */
export interface ThrownProduct {
  readonly id: string;
  readonly name: string;
  /** In its price unit, as a sentence says it — *6 piezas*, *1.5 kg*. */
  readonly quantity: string;
  /** How many times it was written off. */
  readonly times: number;
  readonly reason: WasteReason | null;
}

/**
 * WHAT WAS THROWN AWAY, PRODUCT BY PRODUCT — `7c`, ADR-035 §2.9's third question:
 * quantity, never money. The one written off most often first (*Tu semana*'s
 * pick is its first row), then the larger quantity, then the name.
 *
 * ⚠️ NEVER ORDERED BY QUANTITY ALONE: kilos and pieces do not compare.
 */
export function thrownProducts(
  waste: { readonly rows: readonly WasteHead[]; readonly reversals: readonly ReversalRow[] } | null,
  entries: readonly CatalogEntry[],
  factors: UnitFactors,
): readonly ThrownProduct[] | null {
  if (waste === null) return null;
  const tally = new Map<string, { lines: number; qty: number; name: string | null; unit: string | null; reasons: Map<WasteReason, number> }>();
  for (const doc of standing(waste.rows, waste.reversals)) {
    for (const line of doc.waste_reason_line ?? []) {
      let qty: number;
      try {
        qty = parseDecimal(line.qty_base, SCALE.quantity);
      } catch {
        continue;
      }
      const one = tally.get(line.variant_id) ?? { lines: 0, qty: 0, name: null, unit: null, reasons: new Map<WasteReason, number>() };
      one.lines += 1;
      one.qty += qty;
      one.name = line.variant_name ?? one.name;
      one.unit = line.qty_display_unit ?? one.unit;
      if (isWasteReason(line.reason)) one.reasons.set(line.reason, (one.reasons.get(line.reason) ?? 0) + 1);
      tally.set(line.variant_id, one);
    }
  }
  return [...tally]
    .map(([id, one]) => {
      const entry = entries.find((e) => e.id === id);
      let reason: WasteReason | null = null;
      let most = 0;
      for (const [r, n] of one.reasons) if (n > most) [reason, most] = [r, n];
      return {
        id,
        name: entry?.name ?? one.name ?? ES.numbers.semana.someProduct,
        quantity: quantityOf(one.qty, entry?.priceUnit ?? one.unit, factors),
        times: one.lines,
        reason,
        qty: one.qty,
      };
    })
    .sort((a, b) => b.times - a.times || b.qty - a.qty || a.name.localeCompare(b.name, 'es'))
    .map(({ qty: _, ...shown }) => shown);
}

/** The line under a product: *3 veces · caducado*. */
export function thrownLine(one: ThrownProduct): string {
  const times = ES.numbers.tirado.times(one.times);
  return one.reason === null ? times : `${times} · ${reasonLabel(one.reason)}`;
}

/** A base quantity in the product's price unit: *6 pza*, *1.5 kg*. */
function quantityOf(qty: number, unitCode: string | null, factors: UnitFactors): string {
  const unit = 10 ** SCALE.quantity;
  if (unitCode === null) return String(Math.round(qty / unit));
  const factor = Number(factors[unitCode] ?? '1') || 1;
  const tenths = Math.round((qty / unit / factor) * 10);
  const rest = tenths % 10;
  const shown = rest === 0 ? String(tenths / 10) : `${(tenths - rest) / 10}.${rest}`;
  return spoken(`${shown} ${unitCode}`);
}

/** *64 pza* as a sentence says it: *64 piezas*, and *54 manojo*, *54 manojos*. Any other unit stays as written (*1.5 kg*). */
export function spoken(quantity: string): string {
  const m = /^(\S+) (pza|manojo)$/.exec(quantity);
  if (m === null) return quantity;
  return m[2] === 'pza' ? ES.numbers.semana.piece(m[1] ?? '') : ES.numbers.semana.bunch(m[1] ?? '');
}

/** *13 al 19 de octubre*, or *28 de septiembre al 4 de octubre*. */
export function weekRange(from: string, to: string): string {
  const month = (day: string) => ES.dates.months[Number(day.slice(5, 7)) - 1] ?? '';
  const a = Number(from.slice(8, 10));
  const b = Number(to.slice(8, 10));
  return from.slice(5, 7) === to.slice(5, 7)
    ? ES.numbers.semana.range(`${a}`, `${b} de ${month(to)}`)
    : ES.numbers.semana.range(`${a} de ${month(from)}`, `${b} de ${month(to)}`);
}

/** *$510 más que la semana pasada*. */
export function weekCompare(story: WeekStory): string {
  if (story.compare === null) return '';
  return ES.numbers.semana.compare(story.compare, shownAmount(Math.abs(story.compare)));
}
