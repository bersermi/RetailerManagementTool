// Card 133: which guisado, when she reserves and on her ticket (`@/api/guisados`, `@/lib/apartar`).
import { describe, expect, it } from 'vitest';

import { apartadosFrom, fallaDe } from '@/api/apartados';
import { YA_NO_ESE, conLoElegido, seEligeFrom, type SeElige } from '@/api/guisados';
import { platoTexto } from '@/lib/apartados';
import { eligenTexto, faltaGuisado, guisadoVigente } from '@/lib/apartar';
import { guardarBoletos, leerBoletos } from '@/lib/boletos';
import { ES } from '@/strings';

const elige = (...quedan: number[]): SeElige => ({ linea: 1, pregunta: 'Guisado', guisados: quedan.map((n, i) => ({ id: `g${i}`, nombre: `G${i}`, quedan: n })) });
const fila = (id: string) => ({
  id, code: 418, state: 'apartado', pickup_at: '2026-12-27T20:30:00+00:00', held_until: '2026-12-27T22:00:00+00:00', cancel_until: '2026-12-27T19:30:00+00:00',
  payment: 'efectivo', eat: 'llevar', cancel_reason: null, rate_until: null, my_rating: null,
  kitchen: { id: 'k', name: 'Fonda', giro: null, address: {}, directions: null, page: null },
  lines: [{ line_no: 1, name: 'Comida corrida', surprise: false, quantity: '1.000', unit_price: '60.00', container_price: null }], seal: 's1|x',
});

describe('choosing', () => {
  it('a dish that asks nothing, or one with none left, never stands in her way', () => {
    expect(faltaGuisado(null, null)).toBe(false);
    expect(faltaGuisado(elige(0, 0), null)).toBe(false);
    expect(faltaGuisado(elige(2, 1), null)).toBe(true);
    expect(faltaGuisado(elige(2, 1), 'g1')).toBe(false);
  });

  it('hers holds while some is left; the only one left is hers by itself; none is picked for her otherwise', () => {
    expect(guisadoVigente(elige(2, 1), null)).toBeNull();
    expect(guisadoVigente(elige(2, 1, 3), 'g1')).toBe('g1');
    expect(guisadoVigente(elige(2, 0, 3), 'g1')).toBeNull();
    expect(guisadoVigente(elige(0, 1), null)).toBe('g1');
    expect(guisadoVigente(elige(0, 1), 'g0')).toBeNull();
    expect(guisadoVigente(elige(0, 0), 'g1')).toBeNull();
    expect(guisadoVigente(null, 'g1')).toBeNull();
  });

  it('her page says what there is to choose, without what ran out', () => {
    expect([elige(2, 0, 3), elige(1), elige(0, 0), null].map(eligenTexto)).toEqual(['Eliges: G0 o G2', 'Eliges: G0', null, null]);
    expect(ES.guisado.eligen(['Mole', 'Tinga', 'Huevo'])).toBe('Eliges: Mole, Tinga o Huevo');
    expect(ES.guisado.eligen(['Mole', 'Omelet'])).toBe('Eliges: Mole u Omelet');
  });

  it('the last one taken by somebody else is said, and she may choose again', () => {
    expect(ES.apartar.fallas[fallaDe({ code: YA_NO_ESE })]).toBe('Ese se acaba de terminar. Elige otro.');
  });

  it('reads the answer, and one it cannot read asks nothing', () => {
    const buena = { line_no: 2, asks: 'Guisado', options: [{ id: 'a', name: 'Mole', left: 0 }, { id: 'b', name: '', left: 2 }] };
    expect(seEligeFrom([buena, { line_no: 1, asks: 'X', options: [] }, 7])).toEqual([{ linea: 2, pregunta: 'Guisado', guisados: [{ id: 'a', nombre: 'Mole', quedan: 0 }] }]);
    expect(seEligeFrom(null)).toEqual([]);
  });
});

describe('her ticket', () => {
  const filas = conLoElegido([fila('r1'), fila('r2'), fila('r3')], [{ reservation_id: 'r1', asks: 'Guisado', name: 'Mole' }, { reservation_id: 'r2', asks: 'Guisado', name: null }]);

  it('says what she chose, that she chooses at pickup, or nothing', () => {
    expect(apartadosFrom(filas).map(platoTexto)).toEqual([
      'Comida corrida · Mole · 1 · para llevar', 'Comida corrida · eliges al recoger · 1 · para llevar', 'Comida corrida · 1 · para llevar']);
  });

  it('still says it with no signal, from the copy her phone keeps', () => {
    const datos = new Map<string, string>();
    const store = { getItem: (k: string) => datos.get(k) ?? null, setItem: (k: string, v: string) => void datos.set(k, v), removeItem: (k: string) => void datos.delete(k) };
    const ahora = new Date('2026-12-27T20:00:00Z');
    guardarBoletos(store, 'ana', ahora, filas);
    expect(platoTexto(apartadosFrom(leerBoletos(store, 'ana', ahora)?.filas)[0])).toContain('Mole');
  });

  it('is as always when the database does not answer what was chosen', () => {
    expect(conLoElegido([fila('r1')], null)).toEqual([fila('r1')]);
  });
});
