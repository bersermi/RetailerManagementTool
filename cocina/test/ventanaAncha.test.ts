import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { MENU_DESDE, PARA_CLIENTES, TABLETA_DESDE, cabeLaTabla, cabenTres, columnaDe, esAncha, tabletaAncha } from '@/theme/ventanaAncha';

// The one rule for a window's width (`@/theme/ventanaAncha`), Wera Tienda's.
describe('a wide window', () => {
  it('starts where the menu fits', () => {
    expect(esAncha(MENU_DESDE)).toBe(true);
    expect(esAncha(MENU_DESDE - 1)).toBe(false);
  });

  it('is a tablet lying down, and neither one standing up nor a phone lying down', () => {
    expect(tabletaAncha(1280, 800)).toBe(true);
    expect(tabletaAncha(800, 1280)).toBe(false);
    expect(tabletaAncha(915, 412)).toBe(false);
  });

  it('turns from the same size: what the build lets turn is what is drawn wide', () => {
    const giro = readFileSync(fileURLToPath(new URL('../modules/giro/android/src/main/java/mx/wera/cocina/giro/GiroPackage.kt', import.meta.url)), 'utf8');
    expect(giro).toContain(`const val TABLETA_DESDE = ${TABLETA_DESDE}\n`);
  });

  it('draws what stands in columns wider than one list or one form', () => {
    expect(columnaDe('/')).toBeGreaterThan(columnaDe('/calificaciones') ?? 0);
    expect(columnaDe(PARA_CLIENTES)).toBeUndefined();
    expect(columnaDe('/comandas') ?? 0).toBeGreaterThan(columnaDe('/mesas') ?? 0);
    expect(columnaDe('/apartados')).toBe(columnaDe('/'));
  });

  it('puts the list, the order and the code side by side on an ordinary laptop, and not in the narrowest window with a menu', () => {
    expect(cabenTres(1366)).toBe(true);
    expect(cabenTres(MENU_DESDE)).toBe(false);
    expect([1024, 1280].map(cabeLaTabla)).toEqual([false, true]);
  });
});
