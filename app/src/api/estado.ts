// ============================================================================
// THE MONTH'S STATEMENT, AS A CONTRACT WITH POSTGRES AND AS FIGURES. Card
// wera-mx/pendientes#90, on the owner's yes to the sample of 2026-12-26.
//
// `month_statement` (`0112`) answers a shop's month already added up; this module
// reads that answer and decides everything on the page that has a right answer —
// what is compared with what, which unit a quantity reads in, the order of the
// lines. `@/export/estadoHtml` only sets it on paper.
//
// ⚠️ IT AGREES WITH *TU MES* (`@/api/month`): only documents that stand, and the
// month under way against the SAME DAYS of the one before. ⚠️ WASTE HAS NO MONEY,
// and nothing here takes purchases from sales (área 9).
// ============================================================================

import { SCALE, divRoundHalfUpAwayFromZero, formatDecimal, parseDecimal } from '@tienda/money';

import { addressComplete, toStoreAddress } from '@/api/collection';
import { monthShift, monthTitle, plainAmount } from '@/api/monthExport';
import { WASTE_REASONS, isWasteReason, type WasteReason } from '@/api/waste';
import { ES } from '@/strings';

/** The function. ⚠️ One json value, so `max_rows` never cuts it (`SALES_FUNCTION`'s reason). */
export const STATEMENT_FUNCTION = 'month_statement';

export function statementArgs(shopId: string, month: string): {
  readonly p_workspace_id: string;
  readonly p_month: string;
} {
  return { p_workspace_id: shopId, p_month: month };
}

/** ⚠️ Not in `PERSISTED_KEYS`: a month of the shop's money stays off the phone's disk. */
export function statementKey(month: string): readonly unknown[] {
  return ['export', 'statement', month];
}

// ------------------------------------------------------------- the answer ----

export interface StatementAnswer {
  readonly stores: readonly {
    readonly name: string;
    readonly street: string | null;
    readonly street_number: string | null;
    readonly colonia: string | null;
    readonly city: string | null;
    readonly postal_code: string | null;
  }[];
  readonly first_sale_day: string | null;
  readonly days: readonly {
    readonly day: string;
    readonly sales: number;
    readonly sold_net: string;
    readonly sold_tax: string;
    readonly deliveries: number;
    readonly bought_net: string;
    readonly bought_tax: string;
  }[];
  readonly products: readonly (Measured & { readonly sales: number; readonly gross: string })[];
  readonly deliveries: readonly {
    readonly day: string;
    readonly provider: string;
    readonly is_generic: boolean;
    readonly products: number;
    readonly biggest: readonly string[];
    readonly gross: string;
  }[];
  readonly waste: readonly (Measured & { readonly reason: string })[];
}

/** A product and how much of it, in its base unit, as the database writes it. */
interface Measured {
  readonly name: string;
  readonly base_unit_code: string;
  readonly sell_unit_code: string;
  readonly qty_base: string;
}

// ------------------------------------------------------------ the figures ----

/** The units a statement speaks in, in the order it lists them. */
export const SHEET_UNITS = ['kg', 'l', 'pza', 'manojo'] as const;
export type SheetUnit = (typeof SHEET_UNITS)[number];

/** One side of the month — what was sold, or what was bought. Integer centavos (`R5`). */
export interface Side {
  readonly count: number;
  readonly net: number;
  readonly tax: number;
  readonly gross: number;
}

export interface StatementDay {
  readonly day: string;
  readonly sales: number;
  readonly sold: number;
  readonly deliveries: number;
  readonly bought: number;
}

export interface SoldProduct {
  readonly name: string;
  readonly unit: SheetUnit;
  /** Thousandths of the base unit, as `parseDecimal` reads `qty_base`. */
  readonly qty: number;
  readonly sales: number;
  readonly gross: number;
}

export interface Delivery {
  readonly day: string;
  readonly products: number;
  readonly biggest: readonly string[];
  readonly gross: number;
}

export interface Supplier {
  readonly name: string;
  readonly generic: boolean;
  readonly gross: number;
  readonly deliveries: readonly Delivery[];
}

export interface ThrownLine {
  readonly name: string;
  readonly unit: SheetUnit;
  readonly qty: number;
  readonly byReason: Readonly<Partial<Record<WasteReason, number>>>;
}

export interface Statement {
  readonly month: string;
  /** The last day it covers: the month's, or today in the month under way. */
  readonly end: string;
  /** The store's address in one line; `''` with none, or with several stores. */
  readonly address: string;
  readonly sold: Side;
  readonly bought: Side;
  /** The month before, or `null` when it is no fair comparison (`monthSales`' rule). */
  readonly previous: {
    readonly month: string;
    readonly sameDays: boolean;
    /** The last day compared: February has no 31st to put in a heading. */
    readonly end: number;
    readonly sold: number;
    readonly bought: number;
  } | null;
  readonly best: { readonly day: string; readonly gross: number } | null;
  /** Every day from the 1st to `end`, the empty ones too. */
  readonly days: readonly StatementDay[];
  readonly products: readonly SoldProduct[];
  readonly suppliers: readonly Supplier[];
  readonly thrown: readonly ThrownLine[];
  /** The causes this month has, in the enum's order. */
  readonly reasons: readonly WasteReason[];
}

/** `unreadable` — an answer that is no statement, or a figure in it that did not parse. */
export type StatementRead =
  | { readonly state: 'unreadable' | 'nothing' }
  | { readonly state: 'lines'; readonly statement: Statement };

/** The unit a product reads in: kilos, litres, or the word it is counted by. */
function unitOf(row: Measured): SheetUnit {
  if (row.base_unit_code === 'g') return 'kg';
  if (row.base_unit_code === 'ml') return 'l';
  return row.sell_unit_code === 'manojo' ? 'manojo' : 'pza';
}

function lastDay(month: string): string {
  const next = monthShift(month, 1);
  const days = new Date(Date.UTC(Number(next.slice(0, 4)), Number(next.slice(5, 7)) - 1, 0)).getUTCDate();
  return `${month.slice(0, 8)}${String(days).padStart(2, '0')}`;
}

const money = (text: string): number => parseDecimal(text, SCALE.money);

/**
 * The statement, or why there is none.
 *
 * ⚠️ ONE FIGURE THAT DOES NOT PARSE WITHHOLDS THE WHOLE PAGE, `exportFrom`'s rule: a
 * total that is short with nobody able to see it is worse than no page.
 */
export function statementFrom(answer: StatementAnswer | null, month: string, today: string): StatementRead {
  if (answer === null || !Array.isArray(answer.days)) return { state: 'unreadable' };
  try {
    return read(answer, month, today);
  } catch {
    return { state: 'unreadable' };
  }
}

function read(answer: StatementAnswer, month: string, today: string): StatementRead {
  const current = today.slice(0, 7) === month.slice(0, 7);
  const all = answer.days.map((d) => ({
    day: d.day,
    sales: d.sales,
    soldNet: money(d.sold_net),
    soldTax: money(d.sold_tax),
    deliveries: d.deliveries,
    boughtNet: money(d.bought_net),
    boughtTax: money(d.bought_tax),
  }));
  const mine = all.filter((d) => d.day >= month);
  if (mine.length === 0 && answer.waste.length === 0) return { state: 'nothing' };

  // ⚠️ A phone a day behind its store would cut the last day off: the page covers
  // whatever the answer holds.
  const latest = mine.at(-1)?.day ?? month;
  const wanted = current ? today : lastDay(month);
  const end = latest > wanted ? latest : wanted;

  const side = (rows: typeof all, kind: 'sold' | 'bought'): Side => {
    let count = 0;
    let net = 0;
    let tax = 0;
    for (const d of rows) {
      count += kind === 'sold' ? d.sales : d.deliveries;
      net += kind === 'sold' ? d.soldNet : d.boughtNet;
      tax += kind === 'sold' ? d.soldTax : d.boughtTax;
    }
    return { count, net, tax, gross: net + tax };
  };

  const before = monthShift(month, -1);
  const upTo = `${before.slice(0, 8)}${end.slice(8, 10)}`;
  // As text, *2026-02-31* is after every day February has: a shorter month whole.
  const compared = all.filter((d) => d.day < month && (!current || d.day <= upTo));
  const fair = answer.first_sale_day !== null && answer.first_sale_day <= before;

  const byDay = new Map(mine.map((d) => [d.day, d]));
  const days: StatementDay[] = [];
  for (let n = 1; n <= Number(end.slice(8, 10)); n += 1) {
    const day = `${month.slice(0, 8)}${String(n).padStart(2, '0')}`;
    const d = byDay.get(day);
    days.push({
      day,
      sales: d?.sales ?? 0,
      sold: d === undefined ? 0 : d.soldNet + d.soldTax,
      deliveries: d?.deliveries ?? 0,
      bought: d === undefined ? 0 : d.boughtNet + d.boughtTax,
    });
  }
  let best: Statement['best'] = null;
  for (const d of days) if (d.sold > (best?.gross ?? 0)) best = { day: d.day, gross: d.sold };

  const suppliers = new Map<string, { name: string; generic: boolean; gross: number; deliveries: Delivery[] }>();
  for (const d of answer.deliveries) {
    const name = d.is_generic ? ES.monthExport.direct : d.provider;
    const one = suppliers.get(name) ?? { name, generic: d.is_generic, gross: 0, deliveries: [] };
    const gross = money(d.gross);
    one.gross += gross;
    one.deliveries.push({ day: d.day, products: d.products, biggest: d.biggest, gross });
    suppliers.set(name, one);
  }

  const thrown = new Map<string, { name: string; unit: SheetUnit; qty: number; byReason: Partial<Record<WasteReason, number>> }>();
  for (const row of answer.waste) {
    // ⚠️ A cause this build does not know would print a line whose parts do not reach its
    // total, so the page waits for the update that names it.
    if (!isWasteReason(row.reason)) return { state: 'unreadable' };
    const unit = unitOf(row);
    const key = `${unit} ${row.name}`;
    const one = thrown.get(key) ?? { name: row.name, unit, qty: 0, byReason: {} };
    const qty = parseDecimal(row.qty_base, SCALE.quantity);
    one.qty += qty;
    one.byReason[row.reason] = (one.byReason[row.reason] ?? 0) + qty;
    thrown.set(key, one);
  }
  const wasted = [...thrown.values()].sort(
    (a, b) => SHEET_UNITS.indexOf(a.unit) - SHEET_UNITS.indexOf(b.unit) || b.qty - a.qty,
  );

  return {
    state: 'lines',
    statement: {
      month,
      end,
      address: addressOf(answer.stores),
      sold: side(mine, 'sold'),
      bought: side(mine, 'bought'),
      previous: fair
        ? {
            month: before,
            sameDays: current,
            end: Number((current && upTo < lastDay(before) ? upTo : lastDay(before)).slice(8, 10)),
            sold: side(compared, 'sold').gross,
            bought: side(compared, 'bought').gross,
          }
        : null,
      best,
      days,
      products: answer.products.map((p) => ({
        name: p.name,
        unit: unitOf(p),
        qty: parseDecimal(p.qty_base, SCALE.quantity),
        sales: p.sales,
        gross: money(p.gross),
      })),
      suppliers: [...suppliers.values()].sort((a, b) => b.gross - a.gross),
      thrown: wasted,
      reasons: WASTE_REASONS.filter((reason) => wasted.some((one) => one.byReason[reason] !== undefined)),
    },
  };
}

function addressOf(stores: StatementAnswer['stores']): string {
  const only = stores.length === 1 ? stores[0] : undefined;
  if (only === undefined) return '';
  const a = toStoreAddress({ id: '', ...only });
  return addressComplete(a) ? ES.address.line(a.street, a.number, a.colonia, a.city, a.postalCode) : '';
}

// ----------------------------------------------------- how a figure is set ----

const grouped = (digits: string): string => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/**
 * Pesos in a column: `$13,176.00`, `−$5,914.48`. ⚠️ ALWAYS WITH CENTAVOS, unlike
 * `formatMXN`: a column whose points do not line up cannot be run down with a finger.
 */
export function sheetAmount(centavos: number): string {
  const [whole = '0', cents = '00'] = plainAmount(Math.abs(centavos)).split('.');
  return `${centavos < 0 ? '−' : ''}$${grouped(whole)}.${cents}`;
}

/** A count with its thousands: `2,682`. */
export function sheetCount(n: number): string {
  return grouped(String(n));
}

/**
 * A quantity's figure, without its unit: kilos and litres to `decimals`, pieces whole —
 * or as they were typed, on the half a piece somebody sold.
 */
export function sheetQty(qty: number, unit: SheetUnit, decimals: 1 | 2 = 2): string {
  const measured = unit === 'kg' || unit === 'l';
  // Thousandths of a gram → hundredths or tenths of a kilo.
  const text = measured
    ? formatDecimal(divRoundHalfUpAwayFromZero(qty, 10 ** (SCALE.quantity + 3 - decimals)), decimals)
    : formatDecimal(qty, SCALE.quantity).replace(/\.?0+$/, '');
  const [whole = '0', rest] = text.split('.');
  return rest === undefined ? grouped(whole) : `${grouped(whole)}.${rest}`;
}

export function sheetUnitWord(qty: number, unit: SheetUnit): string {
  if (unit === 'manojo' && qty !== 10 ** SCALE.quantity) return ES.statement.bunches;
  return ES.units[unit];
}

/** What was thrown away, a phrase per unit: *113.4 kg*, *40 pza*, *92 manojos*. */
export function thrownTotals(thrown: readonly ThrownLine[]): readonly string[] {
  return SHEET_UNITS.flatMap((unit) => {
    const qty = thrown.reduce((sum, one) => (one.unit === unit ? sum + one.qty : sum), 0);
    return qty === 0 ? [] : [`${sheetQty(qty, unit, 1)} ${sheetUnitWord(qty, unit)}`];
  });
}

/** *Noviembre 2026* — the page's title, and in the head of every sheet. */
export function statementTitle(month: string): string {
  const title = monthTitle(month);
  return title.charAt(0).toUpperCase() + title.slice(1);
}

/** `estado-de-cuenta-2026-11.pdf` — digits, so a folder of them sorts in time order. */
export function statementFileName(month: string): string {
  return `${ES.statement.fileStem}-${month.slice(0, 7)}.pdf`;
}
