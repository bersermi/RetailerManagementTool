import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { DISHES_OF, dishesFrom, dishesOfArgs, type MenuDePlatillos, type PlatilloDelMenu } from '@/api/platillos';
import {
  buscarEn,
  cuandoSeSirve,
  eligeTexto,
  extraTexto,
  gruposDe,
  precioTexto,
  primerosDe,
  seccionesDe,
  tieneMas,
} from '@/lib/platillos';

// Card 132: a kitchen's dishes as a neighbour reads them (`0113`), with delivery 1's two kitchens — three dishes made
// at home, and a restaurant's forty.

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

const plato = (id: string, mas: Partial<PlatilloDelMenu> = {}): PlatilloDelMenu => ({
  id, categoria: null, nombre: id, descripcion: null, foto: null, precio: 4500, dias: null, desde: null, hasta: null, noHay: false, tamanos: [], grupos: [], ...mas,
});
const CASA: MenuDePlatillos = { categorias: [], grupos: [], platillos: [plato('Tamal'), plato('Atole'), plato('Pan')] };
const RESTAURANTE: MenuDePlatillos = {
  categorias: ['Desayunos', 'Guisados', 'Antojitos', 'Bebidas', 'Postres'].map((nombre, i) => ({ id: `c${i}`, nombre })),
  grupos: [
    { id: 'g0', nombre: 'Elige tu guisado', minimo: 1, maximo: 1, opciones: [
      { id: 'o0', nombre: 'Mole', extra: 0, noHay: true }, { id: 'o1', nombre: 'Rajas con crema', extra: 1550, noHay: false }] },
  ],
  platillos: Array.from({ length: 40 }, (_, i) =>
    plato(`Platillo ${i}`, { categoria: `c${i % 5}`, ...(i === 0 && { nombre: 'Chilaquiles', descripcion: 'Con piña', grupos: ['g0'] }) })),
};

describe('the answer read', () => {
  const fila = {
    id: 'p', category_id: 'c', name: 'Chilaquiles', description: null, photo_path: 'k/f', price: null, days: [1, 2], from_minute: 480, to_minute: 720,
    out: false, sizes: [{ id: 't', name: 'Chico', price: '45.05', out: true }], groups: ['g'],
  };
  const dato = {
    categories: [{ id: 'c', name: 'Desayunos' }],
    groups: [{ id: 'g', name: 'Salsa', min_choices: 0, max_choices: null, options: [{ id: 'o', name: 'Verde', extra_price: '0.00', out: false }] }],
    dishes: [fila],
  };

  it('every field, money in centavos', () => {
    expect(dishesFrom(dato)).toEqual({
      categorias: [{ id: 'c', nombre: 'Desayunos' }],
      grupos: [{ id: 'g', nombre: 'Salsa', minimo: 0, maximo: null, opciones: [{ id: 'o', nombre: 'Verde', extra: 0, noHay: false }] }],
      platillos: [{
        id: 'p', categoria: 'c', nombre: 'Chilaquiles', descripcion: null, foto: 'k/f', precio: null, dias: [1, 2], desde: 480, hasta: 720, noHay: false,
        tamanos: [{ id: 't', nombre: 'Chico', precio: 4505, noHay: true }], grupos: ['g'],
      }],
    });
  });

  it('none is three empty lists; a key more, from a later base, is passed over', () => {
    expect(dishesFrom({ categories: [], groups: [], dishes: [] })).toEqual({ categorias: [], grupos: [], platillos: [] });
    expect(dishesFrom({ ...dato, dishes: [{ ...fila, algo: 1 }] })).toBeDefined();
  });

  it.each([
    ['no answer', null],
    ['an error', { message: 'x' }],
    ['a price as a number', { ...dato, dishes: [{ ...fila, price: 45, sizes: [] }] }],
    ['a dish with neither a price nor sizes', { ...dato, dishes: [{ ...fila, sizes: [] }] }],
    ['one that does not say whether there is any', { ...dato, dishes: [{ ...fila, out: undefined }] }],
  ])('%s is unread, never half a menu', (_, dato2) => expect(dishesFrom(dato2)).toBeUndefined());

  it('the function and its argument are the migration’s', () => {
    const sql = readFileSync(join(ROOT, 'supabase/migrations/0113_a_kitchens_dishes.sql'), 'utf8');
    expect(sql).toContain(`create function public.${DISHES_OF}(${Object.keys(dishesOfArgs('k')).join()} uuid)`);
  });
});

describe('her sections', () => {
  it('made at home: three dishes, no title, nothing more to open', () => {
    expect(seccionesDe(CASA)).toEqual([{ id: '', titulo: null, platillos: CASA.platillos }]);
    expect(primerosDe(seccionesDe(CASA)).hayMas).toBe(false);
  });

  it('a restaurant: five sections in her order, and only six dishes on her page', () => {
    const secciones = seccionesDe(RESTAURANTE);
    expect(secciones.map((s) => [s.titulo, s.platillos.length])).toEqual([['Desayunos', 8], ['Guisados', 8], ['Antojitos', 8], ['Bebidas', 8], ['Postres', 8]]);
    const primeros = primerosDe(secciones);
    expect(primeros.hayMas).toBe(true);
    expect(primeros.secciones.map((s) => s.platillos.length)).toEqual([6]);
  });

  it('one category alone has no title; a dish outside every category comes first and none is lost', () => {
    const una = { ...CASA, categorias: [{ id: 'c', nombre: 'Comida' }], platillos: [plato('a', { categoria: 'c' })] };
    expect(seccionesDe(una).map((s) => s.titulo)).toEqual([null]);
    const mezcla = { ...una, platillos: [...una.platillos, plato('b'), plato('d', { categoria: 'ya no está' })] };
    expect(seccionesDe(mezcla).map((s) => [s.titulo, s.platillos.map((p) => p.id)])).toEqual([[null, ['b', 'd']], ['Comida', ['a']]]);
  });

  it('exactly as many as fit has nothing more to open', () => {
    expect(primerosDe(seccionesDe(CASA), 3).hayMas).toBe(false);
    expect(primerosDe(seccionesDe(CASA), 2).hayMas).toBe(true);
  });
});

describe('the words', () => {
  const t = (precio: number) => ({ id: `${precio}`, nombre: 'x', precio, noHay: false });
  it('a price', () => {
    expect(precioTexto(plato('a'))).toBe('$45');
    expect(precioTexto(plato('a', { precio: null, tamanos: [t(9000), t(4505)] }))).toBe('Desde $45.05');
    expect(precioTexto(plato('a', { precio: null, tamanos: [t(9000), t(9000)] }))).toBe('$90');
    // The small one is out today: never a price nobody can have, unless there is none of any.
    expect(precioTexto(plato('a', { precio: null, tamanos: [{ ...t(4500), noHay: true }, t(9000)] }))).toBe('$90');
    expect(precioTexto(plato('a', { precio: null, noHay: true, tamanos: [{ ...t(4500), noHay: true }] }))).toBe('$45');
  });
  it('an extra, and none', () => {
    expect(extraTexto(RESTAURANTE.grupos[0].opciones[1])).toBe('+ $15.50');
    expect(extraTexto(RESTAURANTE.grupos[0].opciones[0])).toBeNull();
  });
  it.each([
    [1, 1, 'Elige 1'], [2, 2, 'Elige 2'], [1, 2, 'Elige de 1 a 2'], [1, null, 'Elige 1 o más'],
    [0, 1, 'Opcional, 1'], [0, 3, 'Opcional, hasta 3'], [0, null, 'Opcional, las que quieras'],
  ])('a group of %s to %s', (minimo, maximo, dice) => {
    expect(eligeTexto({ id: 'g', nombre: 'g', minimo, maximo, opciones: [] })).toBe(dice);
  });
  it.each([
    [null, null, null, null],
    [[1, 2, 3, 4, 5], 480, 720, 'De lunes a viernes, de 8:00 a 12:00'],
    [[7, 6], null, null, 'Los sábados y domingos'],
    [[5], null, null, 'Los viernes'],
    [[1, 3, 5], null, null, 'Los lunes, miércoles y viernes'],
    [null, 780, 1050, 'De 13:00 a 17:30'],
  ])('when it is served: %s %s %s', (dias, desde, hasta, dice) => {
    expect(cuandoSeSirve(plato('a', { dias, desde, hasta }))).toBe(dice);
  });
  it('a name and a price has nothing to unfold', () => {
    expect(tieneMas(plato('a'), [])).toBe(false);
    expect(tieneMas(plato('a', { foto: 'k/f' }), [])).toBe(true);
    expect(tieneMas(plato('a'), gruposDe(RESTAURANTE, RESTAURANTE.platillos[0]))).toBe(true);
  });
});

describe('the search', () => {
  const halla = (busca: string) => buscarEn(RESTAURANTE, busca).flatMap((s) => s.platillos.map((p) => p.nombre));
  it('nothing typed is the whole menu', () => expect(halla('  ')).toHaveLength(40));
  it('by its name, its words or an option, with no accents or capitals', () => {
    for (const busca of ['CHILA', 'pina', 'rajas', 'chilaquiles mole', 'desayunos piña']) expect(halla(busca), busca).toEqual(['Chilaquiles']);
  });
  it('by its category', () => expect(halla('postres')).toHaveLength(8));
  it('and nothing is no section at all', () => expect(buscarEn(RESTAURANTE, 'pizza')).toEqual([]));
});

describe('her page', () => {
  const pagina = readFileSync(join(ROOT, 'itacate/src/app/(vecino)/cocina/[id].tsx'), 'utf8');
  it('her dishes first; her text only once it is known she has none', () => {
    expect(pagina).toMatch(/platillos\.data !== undefined && platillos\.data\.platillos\.length > 0 \? \(\s*<SeccionPlatillos/);
    expect(pagina).toMatch(/\) : !platillos\.isPending && menu\.data != null/);
  });
});
