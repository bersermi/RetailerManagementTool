import { describe, expect, it } from 'vitest';

import type { Insumo, Insumos } from '@/api/insumos';
import type { Platillo, Platillos } from '@/api/platillos';
import { recetasFrom, saveRecipesArgs, type LoQueLleva, type Recetas } from '@/api/recetas';
import { A_LA_VISTA, escritoDe, llevaTexto, paraElegir, partesDe, recetaGuardada, renglonDe, resumenDe } from '@/lib/recetas';
import { ES } from '@/strings';

const insumo = (id: string, parte: Partial<Insumo> = {}): Insumo => ({ id, nombre: id, unidad: null, porCantidad: false, guardado: false, usadoEn: [], lugares: [], ...parte });
const jitomate = insumo('Jitomate', { unidad: 'kg', porCantidad: true });
const tortilla = insumo('Tortilla', { unidad: 'pza', porCantidad: true });
const sal = insumo('Sal');
const insumos: Insumos = { seOfrece: true, cambia: true, compras: false, insumos: [jitomate, sal, tortilla] };
const lleva = (de: string, cantidad: number | null = null, unidad: LoQueLleva['unidad'] = null, otraMedida = false): LoQueLleva => ({ insumo: de, cantidad, unidad, otraMedida });

const platillo = (id: string, parte: Partial<Platillo> = {}): Platillo => ({
  id, categoria: null, nombre: id, descripcion: null, foto: null, precio: 7500, dias: null, desde: null, hasta: null, activo: true, orden: 0, version: 1, noHay: null, tamanos: [], grupos: [], ...parte,
});
const comida = platillo('Comida', { precio: null, tamanos: [{ id: 'media', nombre: 'Media', precio: 5000, noHay: null }, { id: 'completa', nombre: 'Completa', precio: 9000, noHay: null }], grupos: ['guisado'] });
const menu: Platillos = {
  seOfrecen: true, hoy: '2026-12-27', categorias: [], platillos: [platillo('Sopa'), comida, platillo('Torta', { grupos: ['guisado'] })],
  grupos: [{ id: 'guisado', nombre: 'Guisado', minimo: 1, maximo: 1, orden: 0, version: 1, opciones: [{ id: 'tinga', nombre: 'Tinga', extra: 0, noHay: null }] }],
};

describe('what of a dish takes supplies', () => {
  it('a dish alone is itself; with sizes and options, what it always takes comes first', () => {
    expect(partesDe(platillo('Sopa'), menu).map((p) => [p.de, p.nombre])).toEqual([['platillo', 'Sopa']]);
    expect(partesDe(comida, menu).map((p) => [p.de, p.id, p.grupo, p.enCuantos])).toEqual([
      ['platillo', 'Comida', null, 1], ['tamano', 'media', null, 1], ['tamano', 'completa', null, 1], ['opcion', 'tinga', 'Guisado', 2],
    ]);
  });

  it('its line in the dish counts each supply once, and says first what has to be written again', () => {
    const recetas: Recetas = { seOfrece: true, recetas: [{ de: 'platillo', id: 'Comida', lleva: [lleva('Sal')] }, { de: 'opcion', id: 'tinga', lleva: [lleva('Sal'), lleva('Jitomate', 100, 'g')] }] };
    expect([resumenDe(platillo('Sopa'), menu, recetas), resumenDe(comida, menu, recetas)]).toEqual([ES.recetas.nada, ES.recetas.cuantos(2)]);
    expect(resumenDe(comida, menu, { ...recetas, recetas: [{ de: 'tamano', id: 'media', lleva: [lleva('Tortilla', 1, 'kg', true)] }] })).toBe(ES.recetas.otraVez);
    expect([llevaTexto([lleva('Tortilla', 3, 'pza'), lleva('Sal')], insumos), llevaTexto([], insumos)]).toEqual(['Tortilla 3 piezas, Sal', null]);
  });
});

describe('what she writes', () => {
  const sopa = { de: 'platillo', id: 'Sopa' } as const;

  it('⚠️ bought by the kilo, it is asked by the gram; one not kept by quantity asks nothing', () => {
    expect([renglonDe(jitomate).unidad, renglonDe(tortilla).unidad, renglonDe(sal).unidad]).toEqual(['g', 'pza', null]);
  });

  it('⚠️ left empty it is only named, never refused; what is not a quantity is said by its name', () => {
    expect(recetaGuardada(sopa, [{ insumo: 'Jitomate', escrito: '150', unidad: 'g' }, { insumo: 'Tortilla', escrito: ' ', unidad: 'pza' }, renglonDe(sal)], insumos)).toEqual({
      receta: { ...sopa, lleva: [{ insumo: 'Jitomate', cantidad: 150, unidad: 'g' }, { insumo: 'Tortilla', cantidad: null, unidad: null }, { insumo: 'Sal', cantidad: null, unidad: null }] },
    });
    for (const mal of ['0', 'dos', '1.2345']) expect(recetaGuardada(sopa, [{ insumo: 'Jitomate', escrito: mal, unidad: 'g' }], insumos)).toEqual({ falta: ES.recetas.faltaCuanto('Jitomate') });
  });

  it('⚠️ measured otherwise now, how much is asked again, in the measure it has', () => {
    expect(escritoDe([lleva('Tortilla', 200, 'g', true), lleva('Jitomate', 0.5, 'kg')], insumos)).toEqual([{ insumo: 'Tortilla', escrito: '', unidad: 'pza' }, { insumo: 'Jitomate', escrito: '0.5', unidad: 'kg' }]);
  });

  it('its quantity put away with the supply’s is not lost by saving something else', () => {
    const sin: Insumos = { ...insumos, insumos: [{ ...jitomate, porCantidad: false }] };
    expect(recetaGuardada(sopa, escritoDe([lleva('Jitomate', 150, 'g')], sin), sin)).toEqual({ receta: { ...sopa, lleva: [{ insumo: 'Jitomate', cantidad: 150, unidad: 'g' }] } });
  });

  it('she finds one without its accents, and a new one is offered only when it is on no list', () => {
    const muchos: Insumos = { ...insumos, insumos: [...insumos.insumos, insumo('Ajonjolí'), insumo('Viejo', { guardado: true }), ...Array.from({ length: 30 }, (_, n) => insumo(`x${n}`))] };
    expect(paraElegir(muchos, [], 'ajonjoli')).toMatchObject({ cuales: [{ id: 'Ajonjolí' }], nuevo: null });
    expect(paraElegir(muchos, [renglonDe(sal)], 'sal')).toEqual({ cuales: [], faltan: 0, nuevo: null });
    expect(paraElegir(muchos, [], ' Viejo ').nuevo).toBe('Viejo');
    const todos = paraElegir(muchos, [], '');
    expect([todos.cuales.length, todos.faltan, todos.nuevo]).toEqual([A_LA_VISTA, 34 - A_LA_VISTA, null]);
  });
});

describe('what the database is sent and answers', () => {
  it('how much and in what go together, or neither', () => {
    expect(saveRecipesArgs('k', [{ de: 'opcion', id: 'o', lleva: [{ insumo: 'a', cantidad: 0.1 + 0.2, unidad: 'kg' }, { insumo: 'b', cantidad: null, unidad: 'g' }] }]).p_changes.recipes[0]?.supplies).toEqual([
      { supply_id: 'a', quantity: '0.3', unit: 'kg' }, { supply_id: 'b', quantity: null, unit: null },
    ]);
  });

  it('⚠️ an answer that does not say how much is unread, never a dish that takes nothing', () => {
    const con = (s: object) => recetasFrom({ offered: true, recipes: [{ kind: 'platillo', of: 'p', supplies: [s] }] });
    expect(con({ supply_id: 'a', quantity: null, unit: null, other_measure: false })?.recetas[0]?.lleva).toEqual([lleva('a')]);
    for (const mal of [{ supply_id: 'a', other_measure: false }, { supply_id: 'a', quantity: '1', unit: null, other_measure: false }, { supply_id: 'a', quantity: 1, unit: 'g', other_measure: false }]) expect(con(mal)).toBeUndefined();
  });
});
