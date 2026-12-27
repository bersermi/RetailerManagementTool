import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import {
  sheetAmount,
  sheetQty,
  sheetUnitWord,
  statementArgs,
  statementFileName,
  statementFrom,
  statementKey,
  thrownTotals,
  type Statement,
  type StatementAnswer,
} from '@/api/estado';
import { shouldPersistKey } from '@/api/persist';
import { productsLine, statementHtml } from '@/export/estadoHtml';
import { GIRO_SVG, VACA } from '@/export/estadoMarca';
import { ES } from '@/strings';

// ============================================================================
// THE MONTH'S STATEMENT. Card wera-mx/pendientes#90.
//
// ⚠️ §2.11 allows a suite that pins a VALUE a customer sees. What the database adds
// up is `supabase/tests/0112_a_month_added_up.sql`'s; whether a phone prints seven
// sheets and not eight is the owner's to look at.
// ============================================================================

type Day = StatementAnswer['days'][number];
type Product = StatementAnswer['products'][number];
type Bought = StatementAnswer['deliveries'][number];
type Thrown = StatementAnswer['waste'][number];

const day = (over: Partial<Day>): Day => ({
  day: '2026-11-03', sales: 2, sold_net: '100.00', sold_tax: '16.00',
  deliveries: 1, bought_net: '40.00', bought_tax: '0.00', ...over,
});
const product = (over: Partial<Product>): Product => ({
  name: 'Queso fresco', base_unit_code: 'g', sell_unit_code: 'kg', qty_base: '1500.000', sales: 2, gross: '116.00', ...over,
});
const bought = (over: Partial<Bought>): Bought => ({
  day: '2026-11-03', provider: 'Lácteos del Valle', is_generic: false, products: 1, biggest: ['Queso fresco'], gross: '40.00', ...over,
});
const thrown = (over: Partial<Thrown>): Thrown => ({
  name: 'Queso fresco', base_unit_code: 'g', sell_unit_code: 'kg', reason: 'caducado', qty_base: '250.000', ...over,
});
const answer = (over: Partial<StatementAnswer> = {}): StatementAnswer => ({
  stores: [{ name: 'Mi tienda', street: 'Dr. Atl', street_number: '12', colonia: 'Santa María la Ribera', city: 'Ciudad de México', postal_code: '06400' }],
  first_sale_day: '2026-05-01',
  days: [day({})],
  products: [product({})],
  deliveries: [bought({})],
  waste: [thrown({})],
  ...over,
});

const NOV = '2026-11-01';
const LATER = '2026-12-26';
function made(over: Partial<StatementAnswer> = {}, month = NOV, today = LATER): Statement {
  const got = statementFrom(answer(over), month, today);
  if (got.state !== 'lines') throw new Error(got.state);
  return got.statement;
}
const page = (s: Statement, name = 'Cremería Lupita', giro: string | null = 'giro-cremeria'): string =>
  statementHtml(s, { name, giro }, LATER);
const sheetsOf = (html: string): readonly string[] => html.split('<div class="pg').slice(1);

describe('the question', () => {
  it('names the function’s own arguments', () => {
    expect(statementArgs('shop', NOV)).toEqual({ p_workspace_id: 'shop', p_month: NOV });
  });

  it('stays off the phone’s disk', () => {
    expect(shouldPersistKey(statementKey(NOV))).toBe(false);
  });

  it('names the file so a folder of them sorts in time order', () => {
    expect(statementFileName(NOV)).toBe('estado-de-cuenta-2026-11.pdf');
  });
});

describe('the answer', () => {
  it('is unreadable below manager, or with a figure that did not parse', () => {
    expect(statementFrom(null, NOV, LATER).state).toBe('unreadable');
    expect(statementFrom(answer({ days: [day({ sold_net: 'x' })] }), NOV, LATER).state).toBe('unreadable');
    expect(statementFrom(answer({ products: [product({ gross: '' })] }), NOV, LATER).state).toBe('unreadable');
  });

  it('is withheld for a cause this build cannot name', () => {
    expect(statementFrom(answer({ waste: [thrown({ reason: 'regalado' })] }), NOV, LATER).state).toBe('unreadable');
  });

  it('is nothing when only the month before moved', () => {
    const quiet = answer({ days: [day({ day: '2026-10-30' })], products: [], deliveries: [], waste: [] });
    expect(statementFrom(quiet, NOV, LATER).state).toBe('nothing');
  });

  it('adds the month and leaves the one before out of it', () => {
    const s = made({ days: [day({ day: '2026-10-30' }), day({}), day({ day: '2026-11-04', sales: 1, sold_net: '10.00', sold_tax: '0.00' })] });
    expect(s.sold).toEqual({ count: 3, net: 11000, tax: 1600, gross: 12600 });
    expect(s.bought).toEqual({ count: 2, net: 8000, tax: 0, gross: 8000 });
    expect(s.best).toEqual({ day: '2026-11-03', gross: 11600 });
  });

  it('lists every day to the month’s end, and to today in the month under way', () => {
    expect(made().days).toHaveLength(30);
    expect(made({}, NOV, '2026-11-10').days).toHaveLength(10);
    // A phone a day behind its store.
    expect(made({}, NOV, '2026-11-02').days).toHaveLength(3);
  });

  it('merges a supplier’s deliveries, and a generic one is a direct buy', () => {
    const s = made({ deliveries: [bought({}), bought({ provider: 'x', is_generic: true, gross: '90.00' }), bought({ gross: '5.00' })] });
    expect(s.suppliers.map((one) => [one.name, one.gross, one.deliveries.length])).toEqual([
      [ES.monthExport.direct, 9000, 1],
      ['Lácteos del Valle', 4500, 2],
    ]);
  });

  it('prints an address only when it is whole and the only one', () => {
    expect(made().address).toContain('Dr. Atl');
    const one = answer().stores;
    expect(made({ stores: [...one, ...one] }).address).toBe('');
    expect(made({ stores: one.map((s) => ({ ...s, street: null })) }).address).toBe('');
  });
});

describe('what it compares with', () => {
  const october = [day({ day: '2026-10-05' }), day({ day: '2026-10-20' })];

  it('the whole month before, once the month is closed', () => {
    expect(made({ days: [...october, day({})] }).previous).toEqual({
      month: '2026-10-01', sameDays: false, end: 31, sold: 23200, bought: 8000,
    });
  });

  it('the same days of it, in the month under way', () => {
    expect(made({ days: [...october, day({})] }, NOV, '2026-11-10').previous).toMatchObject({ sameDays: true, end: 10, sold: 11600 });
  });

  it('a shorter month whole, and never names a day it does not have', () => {
    const s = made({ days: [day({ day: '2026-02-28' }), day({ day: '2026-03-02' })], first_sale_day: '2026-01-01' }, '2026-03-01', '2026-03-31');
    expect(s.previous).toMatchObject({ end: 28, sold: 11600 });
    expect(page(s)).toContain('1 al 28 de febrero');
  });

  it('with nothing, for a shop that opened during the month before', () => {
    const s = made({ first_sale_day: '2026-10-15' });
    expect(s.previous).toBeNull();
    expect(page(s)).not.toContain(ES.statement.columns.change);
  });
});

describe('a figure on the sheet', () => {
  it('is pesos with their centavos, always', () => {
    expect(sheetAmount(1317600)).toBe('$13,176.00');
    expect(sheetAmount(-591448)).toBe('−$5,914.48');
    expect(sheetAmount(5)).toBe('$0.05');
  });

  it('is kilos and litres to two places, pieces whole or as typed', () => {
    expect(sheetQty(1234567890, 'kg')).toBe('1,234.57');
    expect(sheetQty(1234567890, 'kg', 1)).toBe('1,234.6');
    expect(sheetQty(1200000, 'pza')).toBe('1,200');
    expect(sheetQty(2500, 'pza')).toBe('2.5');
    expect(sheetUnitWord(1000, 'manojo')).toBe('manojo');
    expect(sheetUnitWord(2000, 'manojo')).toBe('manojos');
  });

  it('adds what was thrown away by unit, never across', () => {
    const s = made({
      waste: [
        thrown({}),
        thrown({ reason: 'dañado', qty_base: '750.000' }),
        thrown({ name: 'Huevo', base_unit_code: 'pza', sell_unit_code: 'pza', qty_base: '4.000' }),
        thrown({ name: 'Cilantro', base_unit_code: 'pza', sell_unit_code: 'manojo', qty_base: '2.000' }),
      ],
    });
    expect(thrownTotals(s.thrown)).toEqual(['1.0 kg', '4 pza', '2 manojos']);
    expect(s.reasons).toEqual(['caducado', 'dañado']);
    expect(s.thrown[0]?.byReason).toEqual({ caducado: 250000, 'dañado': 750000 });
  });

  it('names as many products as fit, and counts the rest', () => {
    expect(productsLine(['Pan', 'Leche', 'Queso'], 5)).toEqual({ names: 'Pan, Leche, Queso', more: 2 });
    expect(productsLine(['x'.repeat(40), 'y'.repeat(20)], 2)).toEqual({ names: 'x'.repeat(40), more: 1 });
  });
});

describe('the sheets', () => {
  const many = made({
    products: Array.from({ length: 120 }, (_, i) => product({ name: `Producto ${i}` })),
    deliveries: Array.from({ length: 90 }, (_, i) => bought({ provider: `Proveedor ${i % 3}` })),
  });

  it('says whose it is, of when, and that it is no invoice', () => {
    const first = sheetsOf(page(made()))[0] ?? '';
    for (const said of ['Cremería Lupita', 'Noviembre 2026', '1 al 30 de noviembre de 2026', '26 de diciembre de 2026', '$116.00', 'Dr. Atl', ES.statement.notAnInvoice]) {
      expect(first).toContain(said);
    }
  });

  it('numbers them all, and each says how many there are', () => {
    const sheets = sheetsOf(page(many));
    expect(sheets.length).toBeGreaterThan(5);
    sheets.forEach((sheet, at) => expect(sheet).toContain(ES.statement.sheet(at + 1, sheets.length)));
  });

  it('loses no row to a cut, and repeats none', () => {
    const inside = sheetsOf(page(many)).slice(1).join('');
    for (let i = 0; i < 120; i += 1) expect(inside.split(`>Producto ${i}<`)).toHaveLength(2);
    expect(inside.split('<td class="l">Queso fresco</td>')).toHaveLength(90 + 1 + 1);
  });

  it('never fills a sheet past its height', () => {
    // 21 for the title and the head, and the rows; the smallest overflow is a whole row.
    for (const sheet of sheetsOf(page(many)).slice(1)) {
      expect(sheet.split('<tr').length - 1).toBeLessThanOrEqual(39);
    }
  });

  it('names the supplier again where a sheet cuts the deliveries', () => {
    expect(page(many)).toMatch(/Proveedor \d <i>continúa<\/i>/);
  });

  it('carries no money in what was thrown away — área 9', () => {
    const html = page(made());
    const at = html.lastIndexOf(`<h2 class="m">${ES.statement.thrown}</h2>`);
    expect(at).toBeGreaterThan(0);
    expect(html.slice(at)).not.toContain('$');
  });

  it('says a kind was empty rather than leaving it out', () => {
    const html = page(made({ waste: [], products: [], deliveries: [], days: [day({ deliveries: 0, bought_net: '0.00', sales: 0, sold_net: '0.00', sold_tax: '0.00' })] }));
    for (const line of Object.values(ES.monthExport.noneOfKind)) expect(html).toContain(line);
    expect(html).not.toMatch(/NaN|undefined|null/);
  });

  it('escapes what a shopkeeper typed', () => {
    const html = page(made({ products: [product({ name: 'Pan <dulce> & más' })] }), 'Lupita <b>');
    expect(html).toContain('Pan &lt;dulce&gt; &amp; más');
    expect(html).toContain('Lupita &lt;b&gt;');
    expect(html).not.toContain('<dulce>');
  });

  it('fetches nothing — the shop is offline half the day', () => {
    expect(page(made())).not.toMatch(/<link|<img|<script|url\((?!data:|#)/);
  });

  it('is measured in points, so a sheet fills the paper on every phone', () => {
    const style = /<style>([\s\S]*)<\/style>/.exec(page(made()))?.[1]?.replace(/url\([^)]*\)/g, '') ?? '';
    expect(style).toContain('width: 612pt');
    expect(style).not.toMatch(/\dpx/);
  });
});

describe('what it draws', () => {
  // ⚠️ `estadoMarca.ts` is written by `brand/render-estado.sh`, which nobody runs by itself.
  const paths = (svg: string): readonly string[] => [...svg.matchAll(/ d="([^"]+)"/g)].map((m) => m[1] ?? '');
  const source = (file: string): string => readFileSync(fileURLToPath(new URL(`../../brand/${file}`, import.meta.url)), 'utf8');

  it('is the brand’s own drawings', () => {
    expect(paths(VACA)).toEqual(paths(source('wera-mark.svg')));
    for (const [giro, svg] of Object.entries(GIRO_SVG)) {
      expect(paths(svg).length, giro).toBeGreaterThan(0);
      expect(paths(svg), giro).toEqual(paths(source(`giros/${giro}.svg`)));
    }
  });
});
