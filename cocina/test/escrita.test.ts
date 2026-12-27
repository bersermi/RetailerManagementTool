import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { desechableDe } from '@/api/ajustes';
import { parsePesos } from '@/api/listing';
import { seLeyo, sinComas } from '@/format/escrita';
import { pesosDe } from '@/lib/cambiosDeMenu';
import { cuantoDice, mideDe } from '@/lib/insumos';

const PESOS: readonly (readonly [string, number | null])[] = [
  ['65,50', 6550], ['65,5', 6550], ['$ 65,50 ', 6550], ['0,50', 50], [',50', 50], ['65.50', 6550], ['65', 6500],
  ['1,250', 125000], ['1,250.00', 125000], ['1,250,50', 125050], ['12,345,678', 1234567800], ['1,250.5', 125050],
  ['0,250', null], ['1.250,50', null], ['1,25,50', null], ['1,2500', null], ['12,34,567', null], ['65,555', 6555500], ['1,250.555', null], ['-5,50', null], [',', null], ['1,', null], ['', null],
];

describe('one rule for a comma, in every box', () => {
  it('of money: two figures after it are the centavos’, three are thousands, and anything else is no price', () => {
    expect(PESOS.map(([typed]) => [typed, parsePesos(typed)])).toEqual(PESOS);
    expect(PESOS.map(([typed]) => pesosDe(typed))).toEqual(PESOS.map(([, centavos]) => centavos));
    expect(desechableDe('5,50')).toEqual({ centavos: 550 });
    expect([desechableDe('0,250'), desechableDe(' ')]).toEqual([{ issue: 'forma' }, { issue: 'vacio' }]);
  });

  it('of quantities: the same, with thousandths where nothing else fits', () => {
    expect(['0,250', '2,5', '1,250', '1,250.5', '1,250,125', '12 500', '$5'].map((t) => cuantoDice(t, 'pza'))).toEqual([0.25, 2.5, 1250, 1250.5, 1250125, null, null].map((x) => (x !== null && x > 999999 ? null : x)));
  });

  it('⚠️ but in kilos and litres 1,250 is 1.250, as a scale writes it; grams, millilitres and pieces are a thousand', () => {
    expect((['kg', 'l', 'g', 'ml', 'pza', null] as const).map((u) => cuantoDice('1,250', u))).toEqual([1.25, 1.25, 1250, 1250, 1250, 1250]);
    expect(['0,250', '2,5', '12,345', '1,250.5', '1,250,125', '1.250', '1250'].map((t) => cuantoDice(t, 'kg'))).toEqual([0.25, 2.5, 12.345, 1250.5, null, 1.25, 1250]);
    expect((['kg', 'l', 'g'] as const).map((u) => seLeyo('1,250', mideDe(u)))).toEqual(['1.25', '1.25', '1250']);
    // Money never: three figures after a comma are thousands.
    expect(parsePesos('1,250')).toBe(125000);
  });

  it('and with a comma the box says how it was read; without one, or while it is no figure, nothing', () => {
    expect(['1,250', '65,50', '65.50', '1,', 'a,5'].map((t) => seLeyo(t, 'pesos'))).toEqual(['$1,250.00', '$65.50', null, null, null]);
    expect(['1,250', '0,250', '12'].map((t) => seLeyo(t, 'cantidad'))).toEqual(['1250', '0.25', null]);
    expect(sinComas('65.555', 2)).toBe('65.555');
  });

  it('no screen reads a comma by itself', () => {
    const src = join(__dirname, '../src');
    const propios = readdirSync(src, { recursive: true, encoding: 'utf8' })
      .filter((f) => /\.tsx?$/.test(f) && f !== join('format', 'escrita.ts'))
      .filter((f) => /replace\(\/(?:,|\[[^\]]*,\$?\])\/g?, ''\)/.test(readFileSync(join(src, f), 'utf8')));
    // A written menu and an Excel file are not boxes: each already tells thousands from centavos, and Excel's asks when in doubt.
    expect(propios.sort()).toEqual([join('lib', 'menuEnExcel.ts'), join('lib', 'propuestaDeMenu.ts'), join('vecinos', 'menu.ts')]);
  });
});
