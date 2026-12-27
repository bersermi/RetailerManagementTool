// Card 133: which guisado, on her offer and on what was reserved (`@/lib/guisados`, `@/api/guisados`).
import { describe, expect, it } from 'vitest';

import { reservasFrom } from '@/api/apartados';
import { conLoElegido, eleccionesFrom, type Elecciones } from '@/api/guisados';
import { attemptFor, emptyLine, publishBody, type LineDraft, type Listing } from '@/api/listing';
import type { Platillos } from '@/api/platillos';
import { queTexto } from '@/lib/apartados';
import { choicesDe, conLoRepetido, conOpcion, eligeDe, eligenTexto, listasParaElegir, revisarElige, sonMasQue } from '@/lib/guisados';
import { planDeRepetir } from '@/lib/hoy';
import { ES } from '@/strings';

const HOY = '2026-12-27';
const op = (id: string, nombre: string, extra = 0, noHay: string | null = null) => ({ id, nombre, extra, noHay });
const MENU: Platillos = {
  seOfrecen: true, hoy: HOY, categorias: [], platillos: [],
  grupos: [
    { id: 'g1', nombre: 'Guisado', minimo: 1, maximo: 1, orden: 0, version: 1, opciones: [op('mole', 'Mole'), op('rajas', 'Rajas', 0, HOY), op('huevo', 'Con huevo', 1500), op('tinga', 'Tinga', 0, '2026-12-26')] },
    { id: 'g2', nombre: 'Vacía', minimo: 0, maximo: null, orden: 1, version: 1, opciones: [] },
  ],
};
const ANTES: Elecciones = {
  seOfrece: true,
  ofertas: [{ ofertaId: 'o1', linea: 1, pregunta: 'Guisado', opciones: [
    { nombre: 'Mole', cuantos: 3, quedan: 0, opcion: 'mole' }, { nombre: 'Rajas', cuantos: null, quedan: 2, opcion: 'rajas' }, { nombre: 'Chicharrón', cuantos: null, quedan: 2, opcion: null }] }],
  elegidas: { r1: 'Mole' },
};
const GUISADO = MENU.grupos[0];
const linea = (cambio: Partial<LineDraft> = {}): LineDraft => ({ ...emptyLine('k'), name: 'Comida corrida', price: '60', usual: '120', count: '5', ...cambio });
const T = ES.guisados;

describe('on her offer', () => {
  it('nothing is asked until she says so, and the call is today’s, byte for byte', () => {
    const w = { start: new Date(2026, 11, 27, 13), end: new Date(2026, 11, 27, 16) };
    expect(choicesDe([linea(), linea({ elige: null })])).toEqual([]);
    expect(publishBody('p', [linea()], w, null, null, [])).toEqual(publishBody('p', [linea()], w));
    expect(publishBody('p', [linea()], w)).not.toHaveProperty('p_choices');
  });

  it('is offered only while Wera offers both, and never an empty list', () => {
    expect(listasParaElegir(MENU, ANTES).map((g) => g.id)).toEqual(['g1']);
    expect(listasParaElegir(MENU, { ...ANTES, seOfrece: false })).toEqual([]);
    expect(listasParaElegir({ ...MENU, seOfrecen: false }, ANTES)).toEqual([]);
    expect(listasParaElegir(undefined, ANTES)).toEqual([]);
    expect(listasParaElegir(MENU, undefined)).toEqual([]);
  });

  it('starts with every one ticked but what ran out today and what costs more, and says why', () => {
    expect(eligeDe(GUISADO, HOY).opciones.map((o) => [o.nombre, o.va, o.aviso])).toEqual([
      ['Mole', true, null], ['Rajas', false, 'noHay'], ['Con huevo', false, 'extra'], ['Tinga', true, null]]);
    expect(eligeDe({ ...GUISADO, opciones: [op('a', 'Arrachera', 3000), op('b', 'Pulpo', 5000, HOY)] }, HOY).opciones.map((o) => o.va)).toEqual([false, false]);
  });

  it('says it when there are more of one than plates, and lets her', () => {
    const elige = conOpcion(eligeDe(GUISADO, HOY), 0, { cuantos: '9' });
    expect([sonMasQue(linea({ elige }), elige.opciones[0]), sonMasQue(linea({ elige, count: '9' }), elige.opciones[0]), sonMasQue(linea({ elige, count: '' }), elige.opciones[0])]).toEqual([5, null, null]);
    expect(revisarElige(linea({ elige }))).toBeNull();
  });

  it('*Así la ven* says what they choose, without what ran out', () => {
    expect(eligenTexto(ANTES, 'o1', 1)).toBe('Eliges: Rajas o Chicharrón');
    expect([eligenTexto(ANTES, 'o1', 2), eligenTexto(undefined, 'o1', 1)]).toEqual([null, null]);
  });

  it('sends what is ticked, by its line, with its count or none', () => {
    const elige = conOpcion(eligeDe(GUISADO, HOY), 0, { cuantos: ' 2 ' });
    expect(choicesDe([linea(), linea({ elige }), linea({ elige, surprise: true })])).toEqual([
      { line_no: 2, asks: 'Guisado', options: [{ name: 'Mole', quantity: 2, menu_option_id: 'mole' }, { name: 'Tinga', quantity: null, menu_option_id: 'tinga' }] }]);
  });

  it('says what is missing, and a bag is never asked', () => {
    const elige = eligeDe(GUISADO, HOY);
    const nada = { ...elige, opciones: elige.opciones.map((o) => ({ ...o, va: false })) };
    expect(revisarElige(linea())).toBeNull();
    expect(revisarElige(linea({ elige }))).toBeNull();
    expect(revisarElige(linea({ elige: nada }))).toBe(T.falta.alguno);
    expect(revisarElige(linea({ elige: nada, surprise: true }))).toBeNull();
    for (const mal of ['0', 'dos', '-1']) expect(revisarElige(linea({ elige: conOpcion(elige, 0, { cuantos: mal }) })), mal).toBe(T.falta.cuantos('Mole'));
    // An odd count on one that is not ticked is not hers to fix.
    expect(revisarElige(linea({ elige: conOpcion(elige, 1, { cuantos: '0' }) }))).toBeNull();
  });

  it('a changed count is another publication, the same one a retry', () => {
    const w = { start: new Date(2026, 11, 27, 13), end: new Date(2026, 11, 27, 16) };
    const con = (cuantos: string) => publishBody('p', [linea()], w, null, null, choicesDe([linea({ elige: conOpcion(eligeDe(GUISADO, HOY), 0, { cuantos }) })]));
    let n = 0;
    const id = () => `id${(n += 1)}`;
    const uno = attemptFor(null, con('2'), id);
    expect(attemptFor(uno, con('2'), id).id).toBe('id1');
    expect(attemptFor(uno, con('3'), id).id).toBe('id2');
  });
});

describe('*Repetir*', () => {
  const ayer: Listing = {
    id: 'o1', placeId: 'p', start: new Date(2026, 11, 26, 13), end: new Date(2026, 11, 26, 16), createdAt: new Date(2026, 11, 26, 9), withdrawnAt: null, desechableCentavos: null,
    lines: [{ name: 'Comida corrida', description: null, tags: [], priceCentavos: 6000, count: 5, surprise: false, usualCentavos: 12000, imagePath: null, llevar: true, aqui: false }],
  };
  const ahora = new Date(2026, 11, 27, 10);

  it('asks what it asked, with its counts; what ran out today is off, what left her menu goes by its name', () => {
    const [l] = conLoRepetido([linea()], ayer, ANTES, MENU);
    expect(l.elige?.opciones.map((o) => [o.nombre, o.va, o.cuantos])).toEqual([
      ['Mole', true, '3'], ['Rajas', false, ''], ['Chicharrón', true, ''], ['Con huevo', false, ''], ['Tinga', false, '']]);
    expect(conLoRepetido([linea()], ayer, { ...ANTES, seOfrece: false }, MENU)[0].elige).toBeUndefined();
    expect(conLoRepetido([linea()], { ...ayer, id: 'otra' }, ANTES, MENU)[0].elige).toBeUndefined();
  });

  it('in one tap keeps them, and opens the form while they are not read or none is left', () => {
    const plan = planDeRepetir(ayer, 'p', ahora, () => 'k', null, { elecciones: ANTES, menu: MENU });
    expect(plan).toMatchObject({ kind: 'publicar', body: { p_choices: [{ line_no: 1, options: [{ name: 'Mole', quantity: 3 }, { name: 'Chicharrón' }] }] } });
    expect(planDeRepetir(ayer, 'p', ahora, () => 'k', null, { elecciones: undefined, menu: MENU })).toEqual({ kind: 'formulario' });
    // The app just opened: her menu not read yet is not that she has none.
    expect(planDeRepetir(ayer, 'p', ahora, () => 'k', null, { elecciones: undefined, menu: undefined })).toEqual({ kind: 'formulario' });
    const soloRajas = { ...ANTES, ofertas: [{ ...ANTES.ofertas[0], opciones: [ANTES.ofertas[0].opciones[1]] }] };
    expect(planDeRepetir(ayer, 'p', ahora, () => 'k', null, { elecciones: soloRajas, menu: MENU })).toEqual({ kind: 'formulario' });
    // A kitchen with no menu: as always.
    const sin = planDeRepetir(ayer, 'p', ahora, () => 'k');
    expect(sin.kind === 'publicar' && 'p_choices' in sin.body).toBe(false);
  });
});

describe('on what was reserved', () => {
  const fila = (id: string, oferta: string) => ({
    id, listing_id: oferta, code: 214, pickup_at: '2026-12-27T19:00:00Z', pickup_day: HOY, held_until: '2026-12-27T22:00:00Z', payment: 'efectivo', eat: 'llevar',
    created_at: '2026-12-27T15:00:00Z', cancelled_at: null, cancelled_by: null, handed_over_at: null, picked_up_at: null,
    reservation_line: [{ line_no: 1, quantity: 1, unit_price: 60, container_price: null, listing_line: { line_no: 1, name: 'Comida corrida', surprise: false } }],
  });

  it('says which one, or that she chooses at pickup, or nothing when the dish asks nothing', () => {
    const [a, b, c] = conLoElegido(reservasFrom([fila('r1', 'o1'), fila('r2', 'o1'), fila('r3', 'o2')]), ANTES);
    expect(queTexto(a)).toBe('1 × Comida corrida · Mole');
    expect(queTexto(b)).toBe(`1 × Comida corrida · ${T.alRecoger}`);
    expect(queTexto(c)).toBe('1 × Comida corrida');
  });

  it('reads the database’s answer, leaving out only what it cannot read', () => {
    const buena = { listing_id: 'o1', line_no: 1, asks: 'Guisado', options: [{ id: 'x', name: 'Mole', quantity: null, left: 4, menu_option_id: null }, { name: 'Mal', left: 'muchos' }] };
    expect(eleccionesFrom({ offered: true, offers: [buena, { listing_id: 'o2' }], chosen: [{ reservation_id: 'r1', asks: 'Guisado', name: 'Mole' }, {}] })).toEqual({
      seOfrece: true, ofertas: [{ ofertaId: 'o1', linea: 1, pregunta: 'Guisado', opciones: [{ nombre: 'Mole', cuantos: null, quedan: 4, opcion: null }] }], elegidas: { r1: 'Mole' },
    });
    expect(eleccionesFrom({ offers: [], chosen: [] })).toBeUndefined();
  });
});
