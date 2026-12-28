import { describe, expect, it } from 'vitest';

import { MENU_DESDE, anchoDeColumna, cabeLaFicha, cabeLaSemana, columnaDe, columnasAnchas, esAncha } from '@/theme/ventana';

// The one rule for a window's width (`@/theme/ventana`).
describe('a wide window', () => {
  it('starts where the menu fits, and a phone held flat is not one', () => {
    expect(esAncha(MENU_DESDE)).toBe(true);
    expect(esAncha(MENU_DESDE - 1)).toBe(false);
    expect(esAncha(390)).toBe(false);
  });

  it('puts more tiles across as it grows, never fewer than the phone', () => {
    expect(columnasAnchas(MENU_DESDE, 'normal', 3)).toBe(3);
    expect(columnasAnchas(1366, 'normal', 3)).toBe(5);
    expect(columnasAnchas(1920, 'normal', 3)).toBeGreaterThan(5);
    expect(columnasAnchas(1366, 'elder', 2)).toBeLessThan(columnasAnchas(1366, 'normal', 3));
  });

  it('gives the table of products its page beside it on an ordinary laptop, and drops what does not fit', () => {
    expect([900, 1024, 1366].map(cabeLaSemana)).toEqual([false, true, true]);
    expect([1024, 1280, 1366].map(cabeLaFicha)).toEqual([false, true, true]);
    expect(columnaDe('/productos')).toBeGreaterThan(columnaDe('/numeros') ?? 0);
  });

  it('gives the three counters the whole window and keeps a reading column on the rest', () => {
    for (const ruta of ['/vender', '/comprar', '/desperdicio']) expect(columnaDe(ruta)).toBeNull();
    expect(anchoDeColumna(1366, '/numeros', true)).toBe(760);
    expect(anchoDeColumna(1366, '/vender', true)).toBe(1366 - 240);
    expect(anchoDeColumna(390, '/numeros', true)).toBe(390);
  });
});
