import { describe, expect, it } from 'vitest';

import { VACIA, encolar, llamadaDe, type EstadoDeCola } from '@/api/cola';
import { platillosFrom, savePlacePricesArgs, type Platillos } from '@/api/platillos';
import type { Sucursal } from '@/api/sucursales';
import { conNoHay, menuDeAqui, menuParaVender, porqueNoHay } from '@/lib/agotados';
import { alAbrir, casillasDe, dondeCuestaOtro, preciosDe } from '@/lib/preciosDeLugar';

// Card 227: the menu of each place, on `0145`.

const HOY = '2026-12-27';
const dish = (id: string, price: string | null, sizes: readonly object[] = []) => ({ id, category_id: null, name: id, description: null, photo_path: null, price, days: null, from_minute: null, to_minute: null, active: true, position: 0, version: 1, out_on: null, out: false, sizes, groups: [] });
const base = { offered: true, today: HOY, categories: [], groups: [], dishes: [dish('mole', '85.00'), dish('agua', null, [{ id: 'medio', name: 'Medio', price: '20.00', out_on: null }, { id: 'litro', name: 'Litro', price: '35.00', out_on: null }])] };
const PLACES = [
  { location_id: 'n', what: 'platillo', id: 'mole', price: '99.50', out_on: null },
  { location_id: 'n', what: 'tamano', id: 'medio', price: '25.00', out_on: HOY },
];
const menu = platillosFrom({ ...base, places: PLACES }) as Platillos;
const [mole, agua] = menu.platillos;
const abiertas = [{ id: 'c', nombre: 'Centro' }, { id: 'n', nombre: 'Norte' }] as unknown as readonly Sucursal[];

describe('227.1 · what each place says, read', () => {
  it('⚠️ a database without it, or with nothing said, is the menu as before', () => {
    expect(platillosFrom(base)).toEqual(platillosFrom({ ...base, places: [] }));
    expect('lugares' in (platillosFrom(base) as Platillos)).toBe(false);
    expect(platillosFrom({ ...base, places: [{ ...PLACES[0], what: 'otra' }] })).toBeUndefined();
  });
});

describe('227.2 · the menu at the place this phone is at', () => {
  it('⚠️⚠️ is sold at its price, and is never edited at it', () => {
    const vende = menuParaVender(menu, 'n');
    expect([vende.platillos[0].precio, vende.platillos[1].tamanos.map((t) => t.precio)]).toEqual([9950, [2500, 3500]]);
    expect(menuDeAqui(menu, 'n').platillos.map((p) => p.precio)).toEqual([8500, null]);
    for (const otro of ['c', null]) expect(menuParaVender(menu, otro)).toBe(menu);
  });
  it('has what that place has', () => {
    expect(menuDeAqui(menu, 'n').platillos[1].tamanos.map((t) => t.noHay)).toEqual([HOY, null]);
    expect(menuDeAqui(menu, 'c')).toBe(menu);
  });
  it('marked at one place it is out there alone; of the whole menu, at every one', () => {
    const aqui = conNoHay(menu, 'platillo', 'mole', HOY, 'c');
    const en = (m: Platillos, lugar: string) => porqueNoHay(menuDeAqui(m, lugar), menuDeAqui(m, lugar).platillos[0], HOY)?.kind ?? null;
    expect([en(aqui, 'c'), en(aqui, 'n')]).toEqual(['marcado', null]);
    const todo = conNoHay(aqui, 'platillo', 'mole', HOY);
    expect([en(todo, 'c'), en(todo, 'n')]).toEqual(['marcado', 'marcado']);
    const vuelve = conNoHay(todo, 'platillo', 'mole', null);
    expect([en(vuelve, 'c'), en(vuelve, 'n')]).toEqual([null, null]);
  });
  it('the tap goes with its place, one waiting for each; with one place, as before', () => {
    const tap = (lugar?: string) => ({ tipo: 'agotado', usuario: 'u', cocina: 'k', reserva: lugar === undefined ? 'platillo:mole' : `platillo:mole@${lugar}`, en: new Date(), que: 'platillo', cosa: 'mole', noHay: true, ...(lugar === undefined ? null : { lugar }) }) as const;
    const { envios } = [tap('n'), tap('c'), tap('n')].reduce<EstadoDeCola>(encolar, VACIA);
    expect(envios.map((e) => (llamadaDe(e, new Date()).args as { p_location_id?: string }).p_location_id).sort()).toEqual(['c', 'n']);
    expect('p_location_id' in llamadaDe(encolar(VACIA, tap()).envios[0], new Date()).args).toBe(false);
  });
});

describe('227.3 · a price for each place', () => {
  const casillas = [...casillasDe(mole, menu, 'c'), ...casillasDe(mole, menu, 'n')];
  const nombre = (l: string) => (l === 'n' ? 'Norte' : 'Centro');
  it('opens with what each charges, empty where it is the menu’s', () => {
    expect(alAbrir(casillas)).toEqual({ 'c:mole': '', 'n:mole': '99.50' });
    expect(casillasDe(agua, menu, 'n').map((c) => [c.tamano, c.general, c.suyo])).toEqual([['Medio', 2000, 2500], ['Litro', 3500, null]]);
  });
  it('⚠️ sends only what changed; emptied, or the menu’s own written again, it follows the menu', () => {
    expect(preciosDe(casillas, alAbrir(casillas), nombre)).toEqual({ precios: [] });
    for (const dicho of ['', '85', ' 85.00 ']) expect(preciosDe(casillas, { 'c:mole': '', 'n:mole': dicho }, nombre)).toEqual({ precios: [{ lugar: 'n', que: 'platillo', id: 'mole', precio: null }] });
    const { precios } = preciosDe(casillas, { 'c:mole': '80,50', 'n:mole': '99.50' }, nombre) as { precios: Parameters<typeof savePlacePricesArgs>[1] };
    expect(savePlacePricesArgs('k', precios)).toEqual({ p_workspace_id: 'k', p_prices: [{ location_id: 'c', what: 'platillo', id: 'mole', price: '80.50' }] });
  });
  it('says at which place it is not right', () => {
    for (const mal of ['0', 'abc', '100000']) expect(preciosDe(casillas, { 'c:mole': '', 'n:mole': mal }, nombre)).toEqual({ falta: expect.stringContaining('Norte') });
  });
  it('names where it costs something else, with more than one open', () => {
    expect(dondeCuestaOtro(mole, menu, abiertas)).toEqual(['Norte']);
    expect(dondeCuestaOtro(mole, menu, abiertas.slice(0, 1))).toEqual([]);
  });
});
