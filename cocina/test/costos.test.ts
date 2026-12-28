import { describe, expect, it } from 'vitest';

import { kitchenMarginArgs, margenFrom, preciosFrom, supplyPricesArgs, type LoQueDejo, type Margen, type Precios } from '@/api/costos';
import type { Insumo, Insumos } from '@/api/insumos';
import type { Grupo, Platillo, Platillos } from '@/api/platillos';
import type { DeQue, LoQueLleva, Recetas } from '@/api/recetas';
import { formatMXN } from '@/format/mxn';
import { costoCorto, costoDe, dejaTexto, dejoTexto, detalleDeLoQueDejo, nombreDe, nombresJuntos, perdidasDe, rangoDe, rangoTexto, seSabeAlgo, sinSaber } from '@/lib/costos';
import { ES } from '@/strings';

const insumo = (id: string): Insumo => ({ id, nombre: id, unidad: 'kg', porCantidad: true, guardado: false, usadoEn: [], lugares: [] });
const insumos: Insumos = { seOfrece: true, cambia: true, compras: true, insumos: ['Queso', 'Masa', 'Sal', 'Pollo', 'Crema'].map(insumo) };
// Queso, $120 the kilo; Masa, $18 the kilo bought by five; Pollo, by the gram.
const precios: Precios = {
  seOfrece: true,
  precios: [
    { insumo: 'Queso', pagado: 12000, cantidad: 1, unidad: 'kg' },
    { insumo: 'Masa', pagado: 9000, cantidad: 5, unidad: 'kg' },
    { insumo: 'Pollo', pagado: 5000, cantidad: 500, unidad: 'g' },
  ],
};
const lleva = (de: string, cantidad: number | null = null, unidad: LoQueLleva['unidad'] = cantidad === null ? null : 'g', otraMedida = false): LoQueLleva => ({ insumo: de, cantidad, unidad, otraMedida });
const recetas = (...cuales: readonly (readonly [DeQue, string, readonly LoQueLleva[]])[]): Recetas => ({ seOfrece: true, recetas: cuales.map(([de, id, suya]) => ({ de, id, lleva: suya })) });
const platillo = (id: string, parte: Partial<Platillo> = {}): Platillo => ({
  id, categoria: null, nombre: id, descripcion: null, foto: null, precio: 4000, dias: null, desde: null, hasta: null, activo: true, orden: 0, version: 1, noHay: null, tamanos: [], grupos: [], ...parte,
});
const relleno: Grupo = { id: 'relleno', nombre: 'Relleno', minimo: 1, maximo: 1, orden: 0, version: 1, opciones: [{ id: 'deQueso', nombre: 'Queso', extra: 0, noHay: null }, { id: 'dePollo', nombre: 'Pollo', extra: 500, noHay: null }] };
const extras: Grupo = { id: 'extras', nombre: 'Extras', minimo: 0, maximo: null, orden: 1, version: 1, opciones: [{ id: 'masQueso', nombre: 'Más queso', extra: 1000, noHay: null }] };
const menu: Platillos = { seOfrecen: true, hoy: '2026-12-27', categorias: [], platillos: [], grupos: [relleno, extras] };
const de = (p: Platillo, r: Recetas) => costoDe(p, menu, r, insumos, precios);

describe('what a dish costs now', () => {
  it('each supply at what it was last paid, in whatever measure it was bought', () => {
    const c = de(platillo('Quesadilla'), recetas(['platillo', 'Quesadilla', [lleva('Queso', 50), lleva('Masa', 0.1, 'kg'), lleva('Pollo', 100)]]));
    // 600 + 180 + 1000 centavos.
    expect(c?.porTamano).toEqual([{ tamano: null, nombre: null, precio: 4000, costo: { de: 1780, a: 1780 }, deja: { de: 2220, a: 2220 } }]);
    expect([costoCorto(c), dejaTexto(c!.porTamano[0])]).toEqual([ES.costos.cuestaCorto(formatMXN(1780)), ES.costos.deja(formatMXN(2220), formatMXN(4000))]);
  });

  it('⚠️ with one price missing there is no cost at all, and it says whose; measured otherwise now, the same', () => {
    const c = de(platillo('Quesadilla'), recetas(['platillo', 'Quesadilla', [lleva('Queso', 50), lleva('Crema', 20), lleva('Masa', 1, 'pza', true)]]));
    expect([c?.faltan, c?.porTamano[0].costo, c?.porTamano[0].deja, costoCorto(c)]).toEqual([['Crema', 'Masa'], null, null, null]);
    expect(dejaTexto(c!.porTamano[0])).toBeNull();
  });

  it('⚠️ what is only named is not in it, and is said; with nothing by quantity there is nothing to say', () => {
    expect(de(platillo('Quesadilla'), recetas(['platillo', 'Quesadilla', [lleva('Queso', 50), lleva('Sal')]]))).toMatchObject({ aparte: ['Sal'], faltan: [], porTamano: [{ costo: { de: 600, a: 600 } }] });
    expect([de(platillo('Quesadilla'), recetas(['platillo', 'Quesadilla', [lleva('Sal')]])), de(platillo('Agua'), recetas())]).toEqual([null, null]);
  });

  it('by size: what it always takes, and what that size adds', () => {
    const torta = platillo('Torta', { precio: null, tamanos: [{ id: 'chica', nombre: 'Chica', precio: 4000, noHay: null }, { id: 'grande', nombre: 'Grande', precio: 6000, noHay: null }] });
    const c = de(torta, recetas(['platillo', 'Torta', [lleva('Queso', 50)]], ['tamano', 'grande', [lleva('Queso', 100)]]));
    expect(c?.porTamano.map((t) => [t.nombre, t.costo?.de, t.deja?.de])).toEqual([['Chica', 600, 3400], ['Grande', 1800, 4200]]);
    expect(costoCorto(c)).toBe(ES.costos.cuestaCorto(ES.costos.deA(formatMXN(600), formatMXN(1800))));
  });

  it('⚠️ by what they choose: from the least to the most, with what an option adds to its price', () => {
    const c = de(platillo('Gordita', { grupos: ['relleno', 'extras'] }), recetas(['opcion', 'deQueso', [lleva('Queso', 50)]], ['opcion', 'dePollo', [lleva('Pollo', 100)]], ['opcion', 'masQueso', [lleva('Queso', 50)]]));
    // The filling costs 600 or 1000 (and 500 more in its price); more cheese, 600 for 1000 more.
    expect(c?.porTamano[0]).toMatchObject({ costo: { de: 600, a: 1600 }, deja: { de: 3400, a: 3900 } });
  });

  it('the least and the most among those she may choose', () => {
    expect([rangoDe([3, 1, 2], 1, 2), rangoDe([3, 1, 2], 0, null), rangoDe([-1, 4], 0, 1), rangoDe([], 1, 1), rangoDe([5], 2, 2)]).toEqual([{ de: 1, a: 5 }, { de: 0, a: 6 }, { de: -1, a: 4 }, { de: 0, a: 0 }, { de: 5, a: 5 }]);
  });

  it('costing more than it is sold for is said in words', () => {
    const cuesta = (deja: { de: number; a: number }) => dejaTexto({ tamano: null, nombre: null, precio: 4000, costo: { de: 0, a: 0 }, deja });
    expect([cuesta({ de: -500, a: -500 }), cuesta({ de: -500, a: 200 }), cuesta({ de: 0, a: 0 })]).toEqual([ES.costos.pierdes(formatMXN(500), formatMXN(4000)), ES.costos.aVecesPierdes(formatMXN(4000)), ES.costos.deja(formatMXN(0), formatMXN(4000))]);
    expect(rangoTexto({ de: 100.2, a: 100.4 })).toBe(formatMXN(100));
  });

  it('names a few, and how many more', () => {
    expect([nombresJuntos([]), nombresJuntos(['Sal']), nombresJuntos(['Sal', 'Aceite', 'Ajo']), nombresJuntos(['A', 'B', 'C', 'D', 'E'])]).toEqual(['', 'Sal', 'Sal, Aceite y Ajo', 'A, B, C y 2 más']);
  });
});

const dejo = (parte: Partial<LoQueDejo> = {}): LoQueDejo => ({ platillo: 'p', tamano: null, nombre: 'Torta', deTamano: null, cuantos: 3, vendido: 12000, costo: 4500, sinEscribir: false, faltan: [], aparte: [], ...parte });
const margen = (parte: Partial<Margen> = {}): Margen => ({ seOfrece: true, vendido: 20000, conocido: { vendido: 12000, costo: 4500 }, platillos: [dejo()], cancelado: { costo: 0, entero: true }, tirado: { costo: 0, entero: true }, ...parte });

describe('what the past days left', () => {
  it('⚠️ what has no whole cost is not in it, and how much was sold of it is said', () => {
    expect([seSabeAlgo(margen()), sinSaber(margen()), seSabeAlgo(margen({ platillos: [dejo({ costo: null })], conocido: { vendido: 0, costo: 0 } }))]).toEqual([true, 8000, false]);
  });

  it('each dish: what it left, or what is missing to know it', () => {
    expect([dejoTexto(dejo()), dejoTexto(dejo({ costo: 13000 })), dejoTexto(dejo({ costo: null }))]).toEqual([formatMXN(7500), ES.costos.perdiste(formatMXN(1000)), ES.costos.noSeSabe]);
    const vendidos = ES.costos.vendidos('3', formatMXN(12000));
    expect(detalleDeLoQueDejo(dejo({ aparte: ['Sal'] }))).toEqual([vendidos, ES.costos.enInsumos(formatMXN(4500)), ES.costos.sinContar('Sal')]);
    expect(detalleDeLoQueDejo(dejo({ costo: null, faltan: ['Queso'], aparte: ['Sal'] }))).toEqual([vendidos, ES.costos.faltaPrecio('Queso')]);
    expect(detalleDeLoQueDejo(dejo({ costo: null, sinEscribir: true }))).toEqual([vendidos, ES.costos.faltaReceta]);
    expect(nombreDe(dejo({ deTamano: 'Grande' }))).toBe('Torta Grande');
  });

  it('⚠️ what was lost is *al menos* while a price is missing, and nothing when nothing was', () => {
    expect(perdidasDe(margen())).toEqual([]);
    expect(perdidasDe(margen({ cancelado: { costo: 900, entero: true }, tirado: { costo: 500, entero: false } })).map((p) => p.cuanto)).toEqual([formatMXN(900), ES.costos.alMenos(formatMXN(500))]);
    expect(perdidasDe(margen({ tirado: { costo: 0, entero: false } }))).toEqual([{ nombre: ES.costos.tirado, cuanto: ES.costos.noSeSabe }]);
  });
});

describe('the contract', () => {
  const plato = { dish_id: 'p', size_id: null, name: 'Torta', size: null, quantity: '3', sold: '120.00', cost: '45.50', unwritten: false, lacks: [], apart: ['Sal'] };
  const margin = { offered: true, from: '2026-12-01', to: '2026-12-27', sold: '200.00', known: { sold: '120.00', cost: '45.50' }, dishes: [plato], cancelled: { cost: '0.00', whole: true }, thrown: { cost: '5.00', whole: false } };

  it('asks by the names it has, and never sends a turn of its own', () => {
    expect([supplyPricesArgs('k'), kitchenMarginArgs('k', 'a', 'b', null)]).toEqual([{ p_workspace_id: 'k' }, { p_workspace_id: 'k', p_from: 'a', p_to: 'b' }]);
  });

  it('reads what was paid and what was left, in centavos', () => {
    expect(preciosFrom({ offered: true, prices: [{ supply_id: 'q', paid: '85.50', quantity: '2.5', unit: 'kg', at: 'x' }] })).toEqual({ seOfrece: true, precios: [{ insumo: 'q', pagado: 8550, cantidad: 2.5, unidad: 'kg' }] });
    expect(margenFrom(margin)).toEqual(margen({ conocido: { vendido: 12000, costo: 4550 }, platillos: [dejo({ costo: 4550, aparte: ['Sal'] })], tirado: { costo: 500, entero: false } }));
  });

  it('⚠️ with one sale of each with its price missing, what is known of the rest is said', () => {
    const parte = margen({ platillos: [dejo({ costo: null })] });
    expect([seSabeAlgo(parte), sinSaber(parte)]).toEqual([true, 8000]);
  });

  it('⚠️ a cost left out is not one unknown: the answer is refused; so is a quantity of nothing', () => {
    const { cost: _, ...sinCosto } = plato;
    expect([margenFrom({ ...margin, dishes: [sinCosto] }), margenFrom({ ...margin, dishes: [{ ...plato, cost: null }] })?.platillos[0].costo, margenFrom(null)]).toEqual([undefined, null, undefined]);
    expect(preciosFrom({ offered: true, prices: [{ supply_id: 'q', paid: '85.50', quantity: '0', unit: 'kg' }] })).toBeUndefined();
  });
});
