import { describe, expect, it } from 'vitest';

import { searchTerm, type CatalogEntry } from '@/api/catalog';
import { leerCaptura, primeroElQueEmpieza } from '@/cart/captura';

describe('the box at a counter with a keyboard', () => {
  it('reads the number before the star, and leaves everything else a search', () => {
    expect(leerCaptura('2*cilantro')).toEqual({ cuanto: '2', busca: 'cilantro' });
    expect(leerCaptura(' 1.250 * jitomate')).toEqual({ cuanto: '1.250', busca: 'jitomate' });
    expect(leerCaptura('0,5*queso')).toEqual({ cuanto: '0,5', busca: 'queso' });
    expect(leerCaptura('.5*queso').cuanto).toBe('0.5');
    expect(leerCaptura('2.*queso').cuanto).toBe('2');
    expect(leerCaptura('12*')).toEqual({ cuanto: '12', busca: '' });
    for (const texto of ['cilantro', '7 up', '*pan', 'a2*b', '']) expect(leerCaptura(texto)).toEqual({ cuanto: null, busca: texto });
  });
  it('puts first what begins as she typed, keeping the day’s order among equals', () => {
    const found = ['Empanizador', 'Vaso para pan', 'Pan dulce', 'Pan blanco'].map((name) => ({ name, term: searchTerm(name) }) as CatalogEntry);
    expect(primeroElQueEmpieza(found, 'PAN').map((one) => one.name)).toEqual(['Pan dulce', 'Pan blanco', 'Vaso para pan', 'Empanizador']);
    expect(primeroElQueEmpieza(found, ' ')).toBe(found);
  });
});
