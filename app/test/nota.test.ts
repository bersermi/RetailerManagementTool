// The delivery's table (card wera-mx/pendientes#67): what a row sends to the basket, and what it shows of the last one.
import { describe, expect, it } from 'vitest';

import type { CatalogEntry, UnitFactors } from '@/api/catalog';
import type { ShopDocument } from '@/api/documents';
import { borradorDe, cifraDe, conModo, conTexto, enCajas, filasDeNota, igualQue, renglonDe, subieron, ultimaDe, type DeDonde } from '@/cart/nota';

const factors: UnitFactors = { kg: '1000.000000', g: '1.000000', pza: '1.000000' };
function entry(over: Partial<CatalogEntry> = {}): CatalogEntry {
  return {
    prebuilt: true,
    picture: null,
    pack: { word: 'caja', holds: '13.000' },
    id: 'jitomate',
    name: 'Jitomate',
    familyId: 'v',
    familyName: 'Verduras',
    priceUnit: 'kg',
    baseUnit: 'g',
    centavos: 2600,
    perBase: '0.026000',
    priceScope: null,
    price: '$26.00 por kg',
    initials: 'J',
    term: 'jitomate',
    ...over,
  } as CatalogEntry;
}
const de = (over: Partial<DeDonde> = {}): DeDonde => ({ entry: entry(), base: 0, stored: undefined, anterior: '0.016000', llegada: undefined, factors, ...over });

describe('a row of the note', () => {
  it('opens with last time\'s cost, for the caja she counts, and sends it untouched', () => {
    const r = renglonDe(de(), undefined);
    expect([r.borrador.modo, r.borrador.cantidad, r.costo, r.perBase, r.qtyBase]).toEqual(['paquete', '', '208', '0.016000', null]);
    const dos = renglonDe(de(), conTexto(r.borrador, 'cantidad', '2', 'kg'));
    expect([dos.qtyBase, dos.perBase, dos.linea?.cuantos]).toEqual([26_000_000, '0.016000', '2']);
  });

  it('takes the cost of one caja, and an emptied cost is last time\'s again', () => {
    const dos = conTexto(borradorDe(de()), 'cantidad', '2', 'kg');
    const cara = renglonDe(de(), conTexto(dos, 'costo', '260', 'kg'));
    expect([cara.perBase, cara.costoUno, cara.anteriorUno, cara.porUnidad]).toEqual(['0.020000', 26000, 20800, 2000]);
    const vacia = renglonDe(de(), conTexto(dos, 'costo', '', 'kg'));
    expect([vacia.costo, vacia.perBase]).toEqual(['', '0.016000']);
  });

  it('has no cost to send where there was no last time, and a zero is a cost', () => {
    const dos = conTexto(borradorDe(de({ anterior: null })), 'cantidad', '2', 'kg');
    expect(renglonDe(de({ anterior: null }), dos).perBase).toBeNull();
    expect(renglonDe(de({ anterior: null }), conTexto(dos, 'costo', '0', 'kg')).perBase).toBe('0.000000');
  });

  it('turns two cajas into their kilos', () => {
    const r = renglonDe(de(), conTexto(conTexto(borradorDe(de()), 'cantidad', '2', 'kg'), 'costo', '260', 'kg'));
    const suelto = conModo(r, 'suelto', factors);
    expect([suelto.modo, suelto.cantidad, suelto.costo]).toEqual(['suelto', '26', '20.00']);
  });

  it('keeps in a box only what it can hold', () => {
    expect([cifraDe('12.345', 2, 6), cifraDe('.5', 3, 5), cifraDe('2,5', 3, 5), cifraDe('2.5', 0, 3), cifraDe('$1a', 2, 6), cifraDe('2.', 3, 5)]).toEqual(['12.34', '0.5', '2.5', '2', '1', '2.']);
  });
});

describe('the last delivery', () => {
  const doc = (id: string, at: string, providerId: string) => ({ id, at, providerId, kind: 'purchase' }) as unknown as ShopDocument;

  it('is this supplier\'s newest', () => {
    expect(ultimaDe([doc('a', '2026-12-01', 'x'), doc('b', '2026-12-03', 'x'), doc('c', '2026-12-05', 'y')], 'x')?.id).toBe('b');
    expect(ultimaDe([doc('c', '2026-12-05', 'y')], 'x')).toBeNull();
  });

  it('comes back as a new note, without what she no longer has', () => {
    const lines = [{ variantId: 'jitomate', base: 26_000_000 }, { variantId: 'ya-no', base: 1 }];
    const nota = igualQue(doc('b', '', 'x'), { scope: 'buy', lines, quotes: {}, providerId: 'x', reason: null, corrects: { id: 'b', at: '', amount: null } as never, wasteDay: 0 }, [entry()]);
    expect([nota.lines.length, nota.corrects, nota.providerId]).toEqual([1, null, 'x']);
  });

  it('comes back in cajas only when they come out whole', () => {
    expect(enCajas(entry(), 26_000_000, '0.016000', undefined, factors)?.linea).toMatchObject({ cuantos: '2', costo: '208' });
    expect(enCajas(entry(), 25_000_000, '0.016000', undefined, factors)).toBeNull();
    expect(enCajas(entry(), 26_000_000, '0.016000', { modo: 'suelto', trae: '', linea: null }, factors)).toBeNull();
  });

  it('shows what this supplier brings and what is already on the note', () => {
    const todo = [entry({ id: 'a' }), entry({ id: 'b' }), entry({ id: 'c' })];
    expect(filasDeNota(todo, null, { a: 'hoy' }, new Set(['c']), false).map((e) => e.id)).toEqual(['a', 'c']);
    expect(filasDeNota(todo, [todo[1] as CatalogEntry], {}, new Set(), false).map((e) => e.id)).toEqual(['b']);
  });

  it('says what went up, and nothing else', () => {
    const caras = subieron(
      [
        { entry: entry(), perBase: '0.020000', anterior: '0.016000' },
        { entry: entry({ id: 'b' }), perBase: '0.010000', anterior: '0.016000' },
        { entry: entry({ id: 'c' }), perBase: '0.010000', anterior: null },
      ],
      factors,
    );
    expect(caras.map((one) => [one.entry.id, one.antes, one.ahora])).toEqual([['jitomate', 1600, 2000]]);
  });
});
