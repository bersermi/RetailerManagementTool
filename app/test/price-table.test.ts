import { describe, expect, it } from 'vitest';

import type { CatalogEntry } from '@/api/catalog';
import { conCambio, enCaja, moverTodos, porGuardar, ultimosCostos, vendidoEstaSemana } from '@/api/priceTable';
import type { SoldDay } from '@/api/sales';

const TIENDA = '00000000-0000-4000-8000-000000000001';
const factors = { kg: '1000', pza: '1' };
const producto = (n: number, centavos: number | null, priceUnit = 'pza') =>
  ({
    id: `00000000-0000-4000-8000-00000000010${n}`,
    name: `P${n}`,
    priceUnit,
    centavos,
    perBase: centavos === null ? null : (centavos / 100 / Number(factors[priceUnit as 'kg'])).toFixed(6),
    priceScope: null,
  }) as unknown as CatalogEntry;
const caro = producto(1, 2600, 'kg');
const barato = producto(2, 850);
const sinPrecio = producto(3, null);
const todos = [caro, barato, sinPrecio];

describe('many prices at once', () => {
  it('writes a price as a person would', () => {
    expect([2600, 1850, 1825, 125000].map(enCaja)).toEqual(['26', '18.5', '18.25', '1250']);
  });

  it('forgets a box that is back at the price it had', () => {
    const uno = conCambio({}, caro, '2a7');
    expect(uno).toEqual({ [caro.id]: '27' });
    expect(conCambio(uno, caro, '26')).toEqual({});
  });

  it('moves every price in view from the one the shop has, so asking twice is asking once', () => {
    const una = moverTodos({}, todos, 'subir', 'porciento', '10');
    expect(una).toEqual({ [caro.id]: '29', [barato.id]: '9.5' });
    expect(moverTodos(una, todos, 'subir', 'porciento', '10')).toEqual(una);
    expect(moverTodos({}, todos, 'bajar', 'pesos', '900')).toEqual({ [caro.id]: '0.5', [barato.id]: '0.5' });
    expect(moverTodos({}, todos, 'subir', 'pesos', '')).toEqual({});
  });

  it('sends what changed, leaves an emptied box alone, and holds back what is not a price', () => {
    const { lista, ilegibles } = porGuardar({ [caro.id]: '28', [barato.id]: '', [sinPrecio.id]: '1.2.3' }, todos, factors, TIENDA, '2026-12-26');
    expect(lista.map((one) => [one.id, one.draft.pricePerBase, one.draft.seen])).toEqual([[caro.id, '0.028000', '0.026000']]);
    expect([...ilegibles]).toEqual([sinPrecio.id]);
  });

  it('takes the last delivery for what a product costs, and this week alone for what it sold', () => {
    const rows = [
      { variant_id: caro.id, day: '2026-12-20', price: '0.0160000000' },
      { variant_id: caro.id, day: '2026-12-01', price: '0.0100000000' },
    ];
    expect([...ultimosCostos(rows, todos, factors)]).toEqual([[caro.id, 1600]]);
    const dia = (day: string, centavos: number) => ({ variantId: caro.id, day, centavos }) as unknown as SoldDay;
    expect(vendidoEstaSemana([dia('2026-12-25', 300), dia('2026-12-26', 200), dia('2026-12-01', 900)], '2026-12-26').get(caro.id)).toBe(500);
  });
});
