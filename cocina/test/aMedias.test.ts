// What she left half done, kept on the phone until it is sent or discarded (`@/lib/aMedias`).
import { describe, expect, it } from 'vitest';

import type { RenglonNuevo } from '@/api/pedidos';
import { A_MEDIAS, guardarAMedias, leerAMedias, olvidarAMedias } from '@/lib/aMedias';
import { SIN_CONTAR, algoContado, contandoOf } from '@/lib/caja';
import { enCurso, guardarEnCurso, type EnCurso } from '@/lib/carro';
import { EN_BLANCO, borradorDe, guardarBorrador } from '@/lib/compras';
import { nombreDeArchivo } from '@/lib/nombreDeArchivo';
import { ponerDeQuienEs } from '@/lib/persona';
import type { DeviceStore } from '@/lib/store';
import { COMO_VA } from '@/lib/vender';

const telefono = () => {
  const m = new Map<string, string>();
  const store: DeviceStore = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
  return { m, store };
};
const las = (h: number, dia = 27) => new Date(2026, 11, dia, h);
const renglon: RenglonNuevo = { id: 'r', platillo: 'p', tamanoId: null, nombre: 'Mole', tamano: null, precio: 8500, cantidad: 2, nota: 'sin sal', elecciones: [{ opcion: 'o', grupo: 'Extras', nombre: 'Huevo', extra: 1200 }] };
const suyo: EnCurso = { carro: [renglon], como: { tipo: 'telefono', app: null, nombre: 'Lupita', paraLas: las(15), descuento: { cuanto: { porciento: 10 }, porque: 'Cliente frecuente' }, promo: null } };
const nada: EnCurso = { carro: [], como: COMO_VA };

describe('the order she was making', () => {
  it('⚠️ is there after the phone closed the app, whole; sold or emptied, nothing of it is left', () => {
    const { m, store } = telefono();
    guardarEnCurso('u/k/', suyo, las(12), store);
    expect(enCurso('u/k/', las(13), store)).toEqual(suyo);
    expect(enCurso('u/k/otro', las(13), store)).toEqual(nada);
    guardarEnCurso('u/k/', nada, las(13), store);
    expect(m.size).toBe(0);
  });

  it('⚠️ on the kitchen’s own device each person has her own: the next one finds none of it, and she finds hers on coming back', () => {
    const { store } = telefono();
    const compra = { ...EN_BLANCO, renglones: [{ id: 'r1', insumo: 'i1', nombre: 'Jitomate', cuanto: '60', unidad: 'pza' as const, medida: 'pza' as const, bultos: null, pagado: '33' }] };
    try {
      ponerDeQuienEs('mari');
      guardarBorrador('pc/k', compra, las(12), store);
      guardarEnCurso('pc/k/', suyo, las(12), store);
      guardarAMedias('conteo:t1', { ...SIN_CONTAR, total: '500' }, las(12), store);
      ponerDeQuienEs('beto');
      expect([borradorDe('pc/k', las(12), store), enCurso('pc/k/', las(12), store), leerAMedias('conteo:t1', las(12), store)]).toEqual([EN_BLANCO, nada, null]);
      // Beto sends and empties his: Mari's stays.
      guardarBorrador('pc/k', { ...compra, proveedor: 'Don Beto' }, las(12), store);
      guardarBorrador('pc/k', EN_BLANCO, las(12), store);
      ponerDeQuienEs('mari');
      expect([borradorDe('pc/k', las(13), store), enCurso('pc/k/', las(13), store)]).toEqual([compra, suyo]);
    } finally {
      ponerDeQuienEs('');
    }
    expect(borradorDe('pc/k', las(13), store)).toEqual(EN_BLANCO);
  });

  it('an hour already past is no hour; tomorrow it is gone, and so with a clock set back', () => {
    const { store } = telefono();
    guardarEnCurso('c', suyo, las(12), store);
    expect(enCurso('c', las(16), store)).toEqual({ ...suyo, como: { ...suyo.como, paraLas: null } });
    expect([enCurso('c', las(9, 28), store), enCurso('c', las(9, 26), store)]).toEqual([nada, nada]);
  });

  it('⚠️ half read is nothing: never an order with a line or a price missing', () => {
    const { store } = telefono();
    for (const mal of [{ ...suyo, carro: [{ ...renglon, precio: '85' }] }, { ...suyo, como: { ...suyo.como, tipo: 'mesa' } }, { carro: [renglon] }, 'x', 7]) {
      guardarAMedias('pedido:c', mal, las(12), store);
      expect(enCurso('c', las(12), store)).toEqual(nada);
    }
    store.setItem(A_MEDIAS, '{no');
    expect(enCurso('c', las(12), store)).toEqual(nada);
  });
});

describe('the till she was counting', () => {
  it('comes back as she left it with its hour; another till’s never, and signed out neither', () => {
    const { m, store } = telefono();
    const contando = { piezas: { 50000: '2', 1000: '7' }, total: null, nota: 'Faltó un vale' };
    guardarAMedias('conteo:u/t1', contando, las(12), store);
    guardarAMedias('conteo:u/t2', { ...SIN_CONTAR, total: '500' }, las(12), store);
    const leido = leerAMedias('conteo:u/t1', las(13), store);
    expect([contandoOf(leido?.que), leido?.en]).toEqual([contando, las(12)]);
    expect(leerAMedias('conteo:u/t3', las(13), store)).toBeNull();
    guardarAMedias('conteo:u/t1', null, las(13), store);
    expect(contandoOf(leerAMedias('conteo:u/t2', las(13), store)?.que)?.total).toBe('500');
    olvidarAMedias(store);
    expect(m.size).toBe(0);
  });

  it('nothing written is nothing to keep; anything else is not a count', () => {
    expect([SIN_CONTAR, { ...SIN_CONTAR, total: '' }, { ...SIN_CONTAR, piezas: { 50: '0' } }].map(algoContado)).toEqual([false, false, true]);
    expect([null, 'x', { piezas: null, total: null, nota: '' }, { piezas: {}, total: 5, nota: '' }].map(contandoOf)).toEqual([null, null, null, null]);
    expect(contandoOf({ piezas: { 50: 3, 100: '4', 77: '1' }, total: null, nota: '' })?.piezas).toEqual({ 100: '4' });
  });
});

it('a file is sent by a name a phone can keep', () => {
  expect([nombreDeArchivo('Ventas diciembre 2026', 'pdf'), nombreDeArchivo('Ticket A/12: «x»', 'png'), nombreDeArchivo('//', 'pdf')]).toEqual(['Ventas diciembre 2026.pdf', 'Ticket A 12 «x».png', 'Wera Cocina.pdf']);
});
