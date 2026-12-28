import { describe, expect, it } from 'vitest';

import type { LoQueUsa, Servicio } from '@/api/servicios';
import { COSAS, NADA_LLEVA, type Cosa, type Poderes } from '@/api/poderes';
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

  it('card 137: her orders stand under her dishes, and what she turns on after them, under both', () => {
    const con = (desde: Partial<Record<Servicio, string>>) => menuDe(DUENA, { ...usa(desde), ofrecidos: ['tarjeta', 'numeros', 'pedidos'] }, true).map((f) => f.ruta).slice(4);
    expect(con({ numeros: '2026-12-01' })).toEqual(['/numeros', '/platillos']);
    expect(con({ numeros: '2026-12-01', pedidos: '2026-12-20' })).toEqual(['/numeros', '/platillos', '/pedidos']);
    expect(con({ numeros: '2026-12-01', pedidos: '2026-12-20', tarjeta: '2026-12-27' })).toEqual(['/numeros', '/platillos', '/pedidos', '/tarjeta']);
  });

  it('card 156: her till too, though she turned it on before her orders', () => {
    const con = menuDe(DUENA, { ...usa({ caja: '2026-12-01', pedidos: '2026-12-20' }), ofrecidos: ['pedidos', 'caja'] }, true).map((f) => f.ruta).slice(4);
    expect(con).toEqual(['/platillos', '/caja', '/pedidos']);
  });

  it('shows a helper no page to change and only the card', () => {
    expect(rutas(false, usa({ tarjeta: '2026-12-01', numeros: '2026-12-02' }))).toEqual(['/', '/apartados', '/ofertas', '/tarjeta']);
  });

  it('`0149`: shows each post its own, and several add up', () => {
    const con = (...suyo: Cosa[]) => Object.fromEntries(COSAS.map((c) => [c, suyo.includes(c) ? 'si' : 'no'])) as unknown as Poderes;
    const todo = { ...usa({ tarjeta: '2026-12-01', pedidos: '2026-12-02', caja: '2026-12-03', insumos: '2026-12-04', mesas: '2026-12-05', comandas: '2026-12-06' }), ofrecidos: ['tarjeta', 'pedidos', 'caja', 'insumos', 'mesas', 'comandas'] } as LoQueUsa;
    const ve = (poderes: Poderes, loQueUsa = todo) => menuDe(NADA_LLEVA, loQueUsa, true, poderes).map((f) => f.ruta);
    const cocina: Cosa[] = ['comandas', 'agotar', 'insumos'];
    expect(ve(con(...cocina))).toEqual(['/', '/apartados', '/platillos', '/insumos', '/comandas']);
    expect(ve(con('pedir', 'cobrar', 'agotar'))).toEqual(['/', '/apartados', '/tarjeta', '/platillos', '/pedidos', '/mesas']);
    expect(ve(con('compras', 'insumos'))).toEqual(['/', '/insumos']);
    expect(ve(con(...cocina, 'publicar'))).toEqual(['/', '/apartados', '/ofertas', '/platillos', '/insumos', '/comandas']);
    // With no kitchen's screen, who cooks reads the list of orders.
    const sinComandas = { ...todo, elecciones: { ...todo.elecciones, comandas: undefined } } as LoQueUsa;
    expect(ve(con(...cocina), sinComandas)).toContain('/pedidos');
    expect(ve(con(...COSAS))).toEqual(menuDe(NADA_LLEVA, todo, true).map((f) => f.ruta));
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
