import { describe, expect, it } from 'vitest';

import { MENU_DESDE, columnaDe, esAncha } from '@/theme/ventanaAncha';

// The one rule for a window's width (`@/theme/ventanaAncha`), Wera Tienda's.
describe('a wide window', () => {
  it('starts where the menu fits', () => {
    expect(esAncha(MENU_DESDE)).toBe(true);
    expect(esAncha(MENU_DESDE - 1)).toBe(false);
  });

  it('draws her tabs wider than what is read or filled in', () => {
    expect(columnaDe('/')).toBeGreaterThan(columnaDe('/publicar'));
    expect(columnaDe('/comandas')).toBeGreaterThan(columnaDe('/mesas'));
  });
});
