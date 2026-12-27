import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import type { CatalogEntry } from '@/api/catalog';
import { parsePackSize, parseTaxRate } from '@/api/catalogEdit';
import { parsePesos, priceOmitted } from '@/api/catalogWrite';
import { conCambio, moverTodos, porGuardar } from '@/api/priceTable';
import { earningsAt } from '@/api/productPage';
import { pricePlan } from '@/api/shelfPrice';
import { precioEscrito } from '@/api/suLista';
import { cifraDe, costoLeido, type Borrador } from '@/cart/nota';
import { baseFromShown } from '@/cart/quantity';
import { seLeyo, sinComas } from '@/format/escrita';

// ⚠️ Wera Cocina's cases, the same (`cocina/test/escrita.test.ts`).
const PESOS: readonly (readonly [string, number | null])[] = [
  ['65,50', 6550], ['65,5', 6550], ['$ 65,50 ', 6550], ['0,50', 50], [',50', 50], ['65.50', 6550], ['65', 6500],
  ['1,250', 125000], ['1,250.00', 125000], ['1,250,50', 125050], ['12,345,678', 1234567800], ['1,250.5', 125050],
  ['0,250', null], ['1.250,50', null], ['1,25,50', null], ['1,2500', null], ['12,34,567', null], ['65,555', 6555500], ['1,250.555', null], ['-5,50', null], [',', null], ['1,', null], ['', null],
];
const FACTORES = { kg: '1000', g: '1', pza: '1', l: '1000' };
const JAMON = { id: 'v1', centavos: 3000, perBase: '0.030000', priceUnit: 'kg', priceScope: null } as unknown as CatalogEntry;

describe('one rule for a comma, in every box', () => {
  it('of money: two figures after it are the centavos\u2019, three are thousands, and anything else is no price', () => {
    expect(PESOS.map(([typed]) => [typed, parsePesos(typed)])).toEqual(PESOS);
    expect([priceOmitted(' $ '), priceOmitted(','), priceOmitted('1,25,50')]).toEqual([true, false, false]);
  });

  it('⚠️ what a price would earn is about the price it saves', () => {
    for (const [typed, centavos] of PESOS) {
      expect(earningsAt(typed, 1000), typed).toBe(centavos === null ? null : centavos - 1000);
      const plan = pricePlan({ workspaceId: 'w', entry: JAMON, typed, factors: FACTORES, today: '2026-12-27' });
      // A price has a ceiling, and that one is over it.
      const perBase = centavos === null || typed === '12,345,678' ? undefined : (centavos / 100000).toFixed(6);
      expect(plan.kind === 'set' ? plan.draft.pricePerBase : undefined, typed).toBe(perBase);
    }
  });

  it('in the table of prices, the boxes of a delivery and a pasted list', () => {
    const guarda = (typed: string) => porGuardar(conCambio({}, JAMON, typed), [JAMON], FACTORES, 'w', '2026-12-27');
    expect(['65,50', '1,250', '30,00', '1,25,50'].map((t) => [guarda(t).lista[0]?.draft.pricePerBase, guarda(t).ilegibles.size])).toEqual([['0.065500', 0], ['1.250000', 0], [undefined, 0], [undefined, 1]]);
    expect(moverTodos({}, [JAMON], 'subir', 'porciento', '12,5')).toEqual({ v1: '34' });
    expect(moverTodos({}, [JAMON], 'subir', 'porciento', '12,500')).toEqual({});
    expect(moverTodos({}, [JAMON], 'subir', 'pesos', '1,250')).toEqual({ v1: '1280' });
    const deCosto = (typed: string) => costoLeido({ costo: cifraDe(typed, 2, 6) } as Borrador).costo;
    expect(['65,50', '1,250', '1,250.00', '65.50', '1,25,50', '65,'].map(deCosto)).toEqual(['65.5', '1250', '1250', '65.50', '1,25,50', '65']);
    // Past six whole figures it is cut as one with no commas is.
    expect([cifraDe('1,234,567', 2, 6), cifraDe('1234567', 2, 6), cifraDe('123,456.50', 2, 6)]).toEqual(['123456', '123456', '123,456.50']);
    expect(['65,50', '1,250', '1,250,50', '1,25,50', '0,250', '19,'].map(precioEscrito)).toEqual(['65.50', '1250', '1250.50', null, null, '19']);
  });

  it('⚠️ of quantities: the same, but a kilo\u2019s three figures are its grams, as a scale writes them', () => {
    const lee = (unit: string) => (typed: string) => { const base = baseFromShown(typed, unit, FACTORES); return base === null ? null : base / 1000; };
    expect(['0,250', '2,5', '1,250', '1,250.5', '1,25,50', '1 250', '$5'].map(lee('kg'))).toEqual([250, 2500, 1250, 1250500, null, null, null]);
    expect(['1,250', '250', '1,250.5'].map(lee('g'))).toEqual([1250, 250, 1250.5]);
    expect(['1,250', '12'].map(lee('pza'))).toEqual([1250, 12]);
    expect([cifraDe('1,250', 3, 5), cifraDe('1,250.5', 3, 5), cifraDe('1,250', 0, 5), cifraDe('2,5', 0, 3)]).toEqual(['1.250', '1250.5', '1250', '2']);
    expect([parsePackSize('1,5'), parsePackSize('1,000'), parseTaxRate('8,5')]).toEqual(['1.500', '1000.000', '0.0850']);
  });

  it('and with a comma a price\u2019s box says how it was read; without one, or while it is no figure, nothing', () => {
    expect(['1,250', '65,50', '65.50', '1,', 'a,5', '99999999999999999,5'].map(seLeyo)).toEqual(['$1,250.00', '$65.50', null, null, null, null]);
    expect(sinComas('65.555', 2)).toBe('65.555');
  });

  it('no screen reads a comma by itself', () => {
    const src = join(__dirname, '../src');
    const propios = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && f !== join('format', 'escrita.ts'))
      .filter((f) => /replace\((?:','|\/(?:,|\[(?!\^)[^\]]*,\$?\])\/g?), '[.]?'\)/.test(readFileSync(join(src, f), 'utf8')));
    // What a cost's box shows while she types it, and not what it is read as.
    expect(propios).toEqual([join('cart', 'nota.ts')]);
  });
});
