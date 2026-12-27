// Card 127: her dishes, between the phone and `0113`. The database's half is `supabase/tests/0113_…`, and the
// two together `docs/checks/127-dishes-contract.sh`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { CAMBIO_EN_OTRO, LIMITES, centavosDe, noHayFrom, pesosTexto, platillosFrom, saveDishesArgs, setDishOutArgs, type Platillo } from '@/api/platillos';

const sql = readFileSync(join(__dirname, '../../supabase/migrations/0113_a_kitchens_dishes.sql'), 'utf8');

const TAMAL = {
  id: 'd1', category_id: null, name: 'Tamal', description: null, photo_path: null, price: '20.00', days: null,
  from_minute: null, to_minute: null, active: true, position: 0, version: 7, out_on: null, out: false, sizes: [], groups: [],
};
const CAFE = {
  ...TAMAL, id: 'd2', category_id: 'c1', name: 'Café', price: null, days: [1, 2], from_minute: 480, to_minute: 720, out_on: '2026-12-27', out: true,
  sizes: [{ id: 's1', name: 'Chico', price: '15.50', out_on: null }], groups: ['g1'],
};
const MENU = {
  offered: true, today: '2026-12-27',
  categories: [{ id: 'c1', name: 'Bebidas', position: 0, version: 3 }],
  groups: [{ id: 'g1', name: 'Leche', min_choices: 0, max_choices: null, position: 0, version: 4,
    options: [{ id: 'o1', name: 'Avena', extra_price: '5.00', out_on: null }] }],
  dishes: [TAMAL, CAFE],
};

describe('her dishes', () => {
  it('writes and reads money without a float', () => {
    expect([0, 5, 1550, 9_999_999].map(pesosTexto)).toEqual(['0.00', '0.05', '15.50', '99999.99']);
    for (const c of [0, 5, 1999, 9_999_999]) expect(centavosDe(pesosTexto(c))).toBe(c);
    expect(['20', '20.5', '-1.00', '', 20, null].map(centavosDe)).toEqual(Array(6).fill(undefined));
  });

  it('reads the whole menu', () => {
    const m = platillosFrom(MENU);
    expect(m?.platillos.map((p) => [p.nombre, p.precio, p.tamanos.length, p.noHay])).toEqual([['Tamal', 2000, 0, null], ['Café', null, 1, '2026-12-27']]);
    expect(m?.grupos[0]).toEqual({ id: 'g1', nombre: 'Leche', minimo: 0, maximo: null, orden: 0, version: 4, opciones: [{ id: 'o1', nombre: 'Avena', extra: 500, noHay: null }] });
  });

  it('reads no half of a menu: one field it does not know is the whole answer unread', () => {
    const malos: unknown[] = [
      null, [], {}, { ...MENU, today: 'hoy' }, { ...MENU, dishes: null }, { ...MENU, offered: undefined },
      { ...MENU, dishes: [{ ...TAMAL, price: 20 }] }, { ...MENU, dishes: [{ ...TAMAL, price: null }] },
      { ...MENU, dishes: [{ ...CAFE, price: '20.00' }] }, { ...MENU, dishes: [{ ...TAMAL, version: undefined }] },
      { ...MENU, categories: [{ id: 'c1', position: 0, version: 1 }] },
    ];
    for (const malo of malos) expect(platillosFrom(malo)).toBeUndefined();
  });

  it('sends back what it read, by the database’s names, with the version it saw', () => {
    const m = platillosFrom(MENU)!;
    const { p_changes: c } = saveDishesArgs('k', { categorias: m.categorias, grupos: m.grupos, platillos: m.platillos });
    const { version, out_on: _1, out: _2, ...cafe } = CAFE;
    expect(c.dishes[1]).toEqual({ ...cafe, seen: version, sizes: [{ id: 's1', name: 'Chico', price: '15.50' }] });
    expect(c.categories).toEqual([{ id: 'c1', seen: 3, name: 'Bebidas', position: 0 }]);
    expect(c.groups[0]).toMatchObject({ seen: 4, min_choices: 0, max_choices: null, options: [{ id: 'o1', name: 'Avena', extra_price: '5.00' }] });
    expect(c.remove).toEqual({ categories: [], groups: [], dishes: [] });
  });

  it('says a new one is new by naming no version', () => {
    const { version: _, ...nuevo } = platillosFrom(MENU)!.platillos[0] as Platillo;
    expect(saveDishesArgs('k', { platillos: [nuevo] }).p_changes.dishes[0]).not.toHaveProperty('seen');
  });

  it('sends the moment of the tap, and reads how it stands', () => {
    expect(setDishOutArgs('k', 'opcion', 'o1', true, new Date('2026-12-27T18:00:00Z')).p_at).toBe('2026-12-27T18:00:00.000Z');
    expect(noHayFrom({ id: 'o1', found: true, out_on: '2026-12-27' })).toEqual({ sigue: true, noHay: '2026-12-27' });
    expect(noHayFrom({ id: 'o1', found: false, out_on: null })).toEqual({ sigue: false, noHay: null });
    expect([null, {}, { found: true }, { found: true, out_on: 'ayer' }].map(noHayFrom)).toEqual(Array(4).fill(undefined));
  });

  it('stops at the database’s own limits', () => {
    const L = LIMITES;
    expect(sql).toContain(`servicio.menu_words(v_one, 'name', ${L.nombre}, true)`);
    expect(sql).toContain(`servicio.menu_words(v_one, 'description', ${L.descripcion}, false)`);
    expect(sql.split(`servicio.menu_words(v_one, 'name', ${L.categoria}, true)`)).toHaveLength(3); // a category's and a group's
    expect(L.grupo).toBe(L.categoria);
    expect(sql).toContain(`servicio.menu_words(v_part, 'name', ${L.tamano}, true)`);
    expect(sql).toContain(`servicio.menu_words(v_part, 'name', ${L.opcion}, true)`);
    expect(sql).toContain(`at most ${L.platillos} dishes, ${L.categorias} categories and ${L.grupos} groups`);
    expect(sql).toContain(`servicio.menu_list(v_one, 'sizes', ${L.tamanosPorPlatillo})`);
    expect(sql).toContain(`servicio.menu_list(v_one, 'groups', ${L.gruposPorPlatillo})`);
    expect(sql).toContain(`servicio.menu_list(v_one, 'options', ${L.opcionesPorGrupo})`);
    expect(sql).toContain(`price <= ${pesosTexto(L.precioCentavos)}`);
    expect(sql).toContain(`errcode = '${CAMBIO_EN_OTRO}'`);
  });
});
