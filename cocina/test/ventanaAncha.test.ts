import { describe, expect, it } from 'vitest';

import { MENU_DESDE, cabenTres, columnaDe, esAncha } from '@/theme/ventanaAncha';

// The one rule for a window's width (`@/theme/ventanaAncha`), Wera Tienda's.
describe('a wide window', () => {
  it('starts where the menu fits', () => {
    expect(esAncha(MENU_DESDE)).toBe(true);
    expect(esAncha(MENU_DESDE - 1)).toBe(false);
  });

  it('draws her tabs wider than what is read or filled in', () => {
    expect(columnaDe('/')).toBeGreaterThan(columnaDe('/publicar'));
    expect(columnaDe('/apartados')).toBe(columnaDe('/'));
  });

  it('puts the list, the order and the code side by side on an ordinary laptop, and not in the narrowest window with a menu', () => {
    expect(cabenTres(1366)).toBe(true);
    expect(cabenTres(MENU_DESDE)).toBe(false);
  });
});
