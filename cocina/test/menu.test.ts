import { describe, expect, it } from 'vitest';

import type { LoQueUsa, Servicio } from '@/api/servicios';
import { NADA_LLEVA } from '@/api/poderes';
import { AL_PIE, estaEn, esPestana, menuDe, sinMenu } from '@/navigation/menu';

const usa = (desde: Partial<Record<Servicio, string>>): LoQueUsa => ({
  elecciones: Object.fromEntries(
    Object.entries(desde).map(([servicio, dia]) => [servicio, { estado: 'on' as const, desde: new Date(dia) }]),
  ),
  ofrecidos: ['tarjeta', 'promociones', 'numeros'],
  proximamente: false,
  pedidosDeMenu: 0,
});
const DUENA = { duena: true, promociones: true, numeros: true };
const rutas = (duena: boolean, loQueUsa?: LoQueUsa) => menuDe(duena ? DUENA : NADA_LLEVA, loQueUsa).map((fila) => fila.ruta);

// The menu of a computer's screen (`@/navigation/menu`).
describe('the menu', () => {
  it('keeps the order it shipped with, and Mi cocina at the foot', () => {
    expect(rutas(true)).toEqual(['/', '/apartados', '/ofertas', '/pagina']);
    expect(AL_PIE.ruta).toBe('/mi-cocina');
  });

  it('adds a service at the bottom, even one that comes first in the features’ own order', () => {
    const antes = rutas(true, usa({ numeros: '2026-12-01' }));
    const despues = rutas(true, usa({ numeros: '2026-12-01', tarjeta: '2026-12-20' }));
    expect(despues.slice(0, antes.length)).toEqual(antes);
    expect(despues.at(-1)).toBe('/tarjeta');
  });

  it('shows a helper no page to change and only the card', () => {
    expect(rutas(false, usa({ tarjeta: '2026-12-01', numeros: '2026-12-02' }))).toEqual(['/', '/apartados', '/ofertas', '/tarjeta']);
  });

  it('says where she is from a room’s inner screens', () => {
    const apartados = menuDe(DUENA, undefined).find((fila) => fila.ruta === '/apartados');
    expect(apartados && estaEn(apartados, '/entregar')).toBe(true);
    expect(apartados && estaEn(apartados, '/')).toBe(false);
    const pagina = menuDe(DUENA, undefined).find((fila) => fila.ruta === '/pagina');
    expect(pagina && estaEn(pagina, '/menu')).toBe(true);
    expect(esPestana('/mi-cocina')).toBe(true);
    expect(esPestana('/ofertas')).toBe(false);
    expect(sinMenu('/ya-estas')).toBe(true);
  });
});
