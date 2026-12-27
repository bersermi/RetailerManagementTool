// Card 185: what she buys, between the phone and `0141` (`@/api/compras`), what waits of it (`@/api/cola`) and what *Compras*
// draws (`@/lib/compras`). The database's half is `supabase/tests/0141_…`.
import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import { VACIA, comprasEnCola, desenlaceDe, encolar, escribirCola, leerCola, llamadaDe, soltado, type Nuevo } from '@/api/cola';
import { compraFrom, compraNuevaOf, comprasFrom, comprasKey, savePurchaseArgs, type Compra, type CompraNueva, type PaginaDeCompras } from '@/api/compras';
import { insumosFrom, insumosKey, type Insumos } from '@/api/insumos';
import { dibujarLlegada } from '@/api/llegada';
import { shouldPersistKey } from '@/api/persist';
import { porEnviarTexto } from '@/lib/apartados';
import { EN_BLANCO, borradorDe, compraDe, compraTexto, comprasConCola, cuantoSeCompro, guardarBorrador, llevaTelefono, medidasPara, paraComprar, proveedoresPara, renglonNuevo, sumaDe, type Borrador, type ComprasLeidas, type RenglonEscrito } from '@/lib/compras';
import { aqui, insumosConCola } from '@/lib/insumos';
import type { DeviceStore } from '@/lib/store';

const las = (h: number, min = 0) => new Date(2026, 11, 27, h, min);
const NADA = { state: null, at: null, by: null };
const fila = (id: string, name: string, place: object = NADA, parte: object = {}) => ({ id, name, unit: null, by_quantity: false, away: false, places: [{ location_id: 'l1', ...place }], ...parte });
const contado = (q: string, state = 'hay') => ({ state, at: las(9).toISOString(), by: 'Ana', minimum: null, needs_count: false, quantity: q, real: q, counted_at: las(9).toISOString(), before: null });
const insumos = insumosFrom({
  offered: true, changes: true, buys: true,
  supplies: [fila('i1', 'Aceite', { ...NADA, state: 'poco' }), fila('i2', 'Jitomate', contado('3'), { unit: 'kg', by_quantity: true }), fila('i3', 'Pollo', contado('0', 'no_hay'), { unit: 'kg', by_quantity: true }), fila('i4', 'Sal')],
}) as Insumos;
const de = (id: string) => insumos.insumos.find((i) => i.id === id)!;

const r = (id: string, insumo: string | null, parte: Partial<RenglonEscrito> = {}): RenglonEscrito => ({ ...renglonNuevo(id, insumo === null ? 'Hielo' : de(insumo)), ...parte });
const b = (renglones: readonly RenglonEscrito[], parte: Partial<Borrador> = {}): Borrador => ({ ...EN_BLANCO, renglones, ...parte });
const hecha = (x: Borrador): CompraNueva => {
  const que = compraDe(x, 'l1', 'c1');
  if ('falta' in que) throw new Error(que.falta);
  return que.compra;
};
const falta = (x: Borrador): string | null => {
  const que = compraDe(x, 'l1', 'c1');
  return 'falta' in que ? que.falta : null;
};

function almacen(): DeviceStore {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } as unknown as DeviceStore;
}

const FILA = {
  id: 'c9', location_id: 'l1', at: '2026-12-27T10:00:00.123456+00:00', supplier: 'La Paloma', by: 'Mari', cancelled_at: null, cancelled_by: null, may_cancel: true, total: '400.00', tax_shown: null,
  lines: [{ id: 'l9', supply_id: 'i2', name: 'Jitomate', unit: 'kg', quantity: '2.5', packs: null, paid: '80.50' }, { id: 'l8', supply_id: null, name: 'Bolsas', unit: null, quantity: null, packs: null, paid: null }],
};
const pagina = (purchases: readonly object[]): PaginaDeCompras => comprasFrom({ offered: true, amounts: true, changes: true, suppliers: [{ id: 'p1', name: 'La Paloma' }], purchases })!;

describe('the answer read', () => {
  it('a purchase, whole, in centavos', () => {
    expect(compraFrom(FILA)).toMatchObject({ proveedor: 'La Paloma', montos: true, total: 40000, iva: null, sePuedeQuitar: true, quitada: null, renglones: [{ cantidad: 2.5, unidad: 'kg', pagado: 8050 }, { insumo: null, cantidad: null, pagado: null }] });
  });
  it('⚠️ without the keys of the money it says that they are not told to her, and nothing is made up', () => {
    const { total: _t, tax_shown: _x, ...sin } = FILA;
    const c = compraFrom({ ...sin, lines: [{ id: 'l9', supply_id: 'i2', name: 'Jitomate', unit: 'kg', quantity: '2.5', packs: null }] })!;
    expect(c).toMatchObject({ montos: false, total: null, renglones: [{ pagado: null }] });
    expect(compraTexto(c, las(12)).monto).toBeNull();
  });
  it('thirty, and there may be more, from the last one\'s moment as it was written; one it cannot read is the whole unread', () => {
    expect(pagina([FILA]).sigue).toBeNull();
    expect(pagina(Array.from({ length: 30 }, () => FILA)).sigue).toBe(FILA.at);
    expect(compraFrom({ ...FILA, total: 400 })).toBeUndefined();
    expect(comprasFrom({ offered: true })).toBeUndefined();
  });
  it('⚠️ what she pays is never kept on the phone', () => {
    expect(shouldPersistKey(comprasKey('u1', 'k1'))).toBe(false);
    expect(shouldPersistKey(insumosKey('u1', 'k1'))).toBe(true);
  });
  it('a list kept from before purchases offers none', () => {
    expect(insumosFrom({ offered: true, changes: true, supplies: [] })?.compras).toBe(false);
  });
});

describe('what she writes', () => {
  it('⚠️ what was bought is enough: nothing else is asked', () => {
    expect(hecha(b([r('r1', 'i1')]))).toEqual({ id: 'c1', lugar: 'l1', proveedor: null, total: null, iva: null, renglones: [{ id: 'r1', insumo: 'i1', nombre: 'Aceite', cantidad: null, unidad: null, bultos: null, pagado: null }] });
    expect(savePurchaseArgs('k1', hecha(b([r('r1', 'i1')])), las(10), las(12)).p_purchase).toEqual({ id: 'c1', location_id: 'l1', lines: [{ id: 'r1', supply_id: 'i1', name: 'Aceite' }], at: las(10).toISOString(), sent: las(12).toISOString() });
  });
  it('in boxes, all of it is what goes; and the amounts as text', () => {
    const c = hecha(b([r('r1', null, { cuanto: '24', unidad: 'pza', bultos: '2', pagado: '$1,300.5' })], { proveedor: '  Don  Beto ', total: '1400', iva: '16' }));
    expect(c).toMatchObject({ proveedor: 'Don Beto', total: 140000, iva: 1600, renglones: [{ cantidad: 48, bultos: 2, pagado: 130050 }] });
    expect(savePurchaseArgs('k1', c, las(10), las(10)).p_purchase).toMatchObject({ supplier: 'Don Beto', total: '1400.00', tax_shown: '16.00', lines: [{ quantity: '48', unit: 'pza', packs: 2, paid: '1300.50' }] });
    expect(cuantoSeCompro(c.renglones[0]!)).toBe('48 piezas, en 2 paquetes');
  });
  it('and what is not right is said before it is sent', () => {
    expect(falta(EN_BLANCO)).toContain('qué compraste');
    expect(falta(b([r('r1', 'i2', { cuanto: 'dos' })]))).toContain('Jitomate');
    expect(falta(b([r('r1', 'i2', { cuanto: '0' })]))).toContain('Jitomate');
    expect(falta(b([r('r1', 'i1', { cuanto: '2' })]))).toContain('en qué se mide');
    expect(falta(b([r('r1', 'i2', { bultos: '3' })]))).toContain('cada paquete');
    expect(falta(b([r('r1', 'i2', { cuanto: '3', bultos: '0' })]))).toContain('cuántos paquetes');
    expect(falta(b([r('r1', 'i2', { cuanto: '999999', bultos: '9' })]))).toContain('Jitomate');
    expect(falta(b([r('r1', 'i2', { pagado: 'x' })]))).toContain('pagaste');
    expect(falta(b([r('r1', 'i2', { pagado: '50' })], { total: '40' }))).toContain('$50');
    expect(falta(b([r('r1', 'i2', { pagado: '50' })], { iva: '60' }))).toContain('IVA');
    expect(falta(b([r('r1', 'i2')], { iva: '' }))).toBeNull();
  });
  it('⚠️ a supplier is a name, never a phone, however it is spaced', () => {
    for (const n of ['Don Beto 5512345678', 'Beto 55 1234 5678', 'Beto (55) 1234-5678']) expect(llevaTelefono(n)).toBe(true);
    for (const n of ['Bodega 12', 'Local 345 y 346']) expect(llevaTelefono(n)).toBe(false);
    expect(falta(b([r('r1', 'i1')], { proveedor: 'Beto 5512345678' }))).toContain('teléfono');
  });
  it('what it comes to, and whether that is all of it', () => {
    expect(sumaDe([r('r1', 'i1', { pagado: '20' }), r('r2', 'i2', { pagado: '30.5' })])).toEqual({ suma: 5050, completa: true });
    expect(sumaDe([r('r1', 'i1', { pagado: '20' }), r('r2', 'i2')])).toEqual({ suma: 2000, completa: false });
    expect(sumaDe([])).toEqual({ suma: 0, completa: false });
  });
});

describe('what there is to tap', () => {
  it('what is gone and then what is low; the rest by its name; and what is on no list is bought too', () => {
    const nada = paraComprar(insumos, 'l1', [], '');
    expect(nada.falta.map((i) => i.id)).toEqual(['i3', 'i1']);
    expect(nada.otros.map((i) => i.id)).toEqual(['i2', 'i4']);
    expect(paraComprar(insumos, 'l1', [], 'JÍTO')).toMatchObject({ falta: [], otros: [{ id: 'i2' }], suelto: 'JÍTO' });
    expect(paraComprar(insumos, 'l1', [], 'jitomate').suelto).toBeNull();
    expect(paraComprar(insumos, 'l1', [r('r1', null)], ' hielo ').suelto).toBeNull();
  });
  it('⚠️ what she has tapped stays where it was', () => {
    expect(paraComprar(insumos, 'l1', [r('r1', 'i3'), r('r2', 'i2')], '')).toEqual(paraComprar(insumos, 'l1', [], ''));
  });
  it('in what she measures it, or by the piece', () => {
    expect(medidasPara(r('r1', 'i2'))).toEqual(['kg', 'g', 'pza']);
    expect(medidasPara(r('r1', null))).toHaveLength(5);
  });
  it('those she has bought from, like what she writes', () => {
    const suyos = [{ id: 'p1', nombre: 'La Paloma' }, { id: 'p2', nombre: 'Don Beto' }];
    expect(proveedoresPara(suyos, '')).toEqual(suyos);
    expect(proveedoresPara(suyos, 'pal')).toEqual([suyos[0]]);
  });
});

describe('left half written', () => {
  it('is there when she opens it again, and gone once it is empty', () => {
    const store = almacen();
    const x = b([r('r1', 'i2', { cuanto: '2', bultos: '3' })], { proveedor: 'La', iva: '' });
    guardarBorrador('u1/k1', x, las(10), store);
    expect(borradorDe('u1/k1', las(11), store)).toEqual(x);
    expect(borradorDe('u2/k1', las(11), store)).toEqual(EN_BLANCO);
    guardarBorrador('u1/k1', EN_BLANCO, las(11), store);
    expect(borradorDe('u1/k1', las(11), store)).toEqual(EN_BLANCO);
  });
});

const compro = (compra: CompraNueva, en = las(10)): Nuevo => ({ usuario: 'u1', cocina: 'k1', tipo: 'compra', reserva: `${compra.id}:compra`, en, compra });
const NUEVA = hecha(b([r('r1', 'i1'), r('r2', 'i2', { cuanto: '500', unidad: 'g', pagado: '20' }), r('r3', 'i3')]));

describe('what waits', () => {
  const cola = [compro(NUEVA), compro(NUEVA)].reduce(encolar, VACIA);
  it('once, however it is tapped, and it is there after a restart', () => {
    expect(comprasEnCola(cola.envios)).toHaveLength(1);
    const store = almacen();
    escribirCola(store, cola, las(10));
    expect(leerCola(store)).toEqual(cola);
    expect(compraNuevaOf({ ...NUEVA, total: -1 })).toBeNull();
    expect(porEnviarTexto(cola.envios)).toBe('1 compra por enviar');
  });
  it('⚠️ says when she wrote it and when it is sent', () => {
    expect(llamadaDe(cola.envios[0]!, las(12)).args).toMatchObject({ p_purchase: { at: las(10).toISOString(), sent: las(12).toISOString() } });
  });
  it('⚠️ is never lost: refused for anything but not being her kitchen\'s, it waits, and she can take it off', () => {
    for (const code of ['TD024', 'TD040', '23505']) expect(desenlaceDe({ code, message: 'x' }, 'compra')).toEqual({ tipo: 'esperar' });
    // What will never be taken as it is does not wait for ever: *Hoy* says it.
    for (const code of ['22023', '23514']) expect(desenlaceDe({ code, message: 'x' }, 'compra')).toMatchObject({ tipo: 'final' });
    expect(desenlaceDe({ code: '42501', message: 'save_purchase: that kitchen is not one of yours' }, 'compra')).toMatchObject({ tipo: 'final' });
    expect(soltado(cola, cola.envios[0]!).envios).toEqual([]);
  });
  it('⚠️ her list says already what came in: it adds to a count, and what was low or gone there is again', () => {
    const luego = insumosConCola(insumos, comprasEnCola(cola.envios));
    const como = (id: string) => aqui(luego.insumos.find((i) => i.id === id)!, 'l1');
    expect(como('i1')).toMatchObject({ estado: 'hay' });
    expect(como('i2')).toMatchObject({ estado: 'hay', cantidad: 3.5 });
    // Gone, and it is not said how much came in: how much there is has to be counted.
    expect(como('i3')).toMatchObject({ estado: 'hay', cantidad: null, faltaContar: true });
    expect(como('i4')).toMatchObject({ estado: null });
  });
  it('⚠️ and a count is not lost for a purchase that does not say how much', () => {
    const luego = insumosConCola(insumos, comprasEnCola(encolar(VACIA, compro(hecha(b([r('r1', 'i2')])))).envios));
    expect(aqui(luego.insumos[1]!, 'l1')).toMatchObject({ estado: 'hay', cantidad: 3 });
  });
  it('drawn first, and once: landed, it is the database\'s', () => {
    const vistas = comprasConCola([pagina([FILA])], comprasEnCola(cola.envios))!;
    expect(vistas.map((c) => c.id)).toEqual(['c1', 'c9']);
    expect(compraTexto(vistas[0]!, las(12))).toEqual({ titulo: 'Aceite, Jitomate y 1 más', monto: null, detalle: 'Por enviar' });
    expect(compraTexto(vistas[1]!, las(12))).toMatchObject({ titulo: 'La Paloma', monto: '$400', detalle: expect.stringContaining('Jitomate, Bolsas') });
    expect(comprasConCola([pagina([{ ...FILA, id: 'c1' }])], comprasEnCola(cola.envios))).toHaveLength(1);
    // ⚠️ Written by the last one at the kitchen's device, and not sent yet: the next one reads it without what was paid, unless she sees everybody's.
    const ajenas = (montos: boolean) => comprasConCola([{ ...pagina([FILA]), montos }], comprasEnCola(cola.envios), () => true)![0]!;
    expect(ajenas(false)).toMatchObject({ montos: false, total: null, iva: null, sePuedeQuitar: false });
    expect(ajenas(false).renglones.every((x) => x.pagado === null)).toBe(true);
    expect(ajenas(true)).toEqual(vistas[0]);
    expect(comprasConCola(undefined, comprasEnCola(cola.envios), () => true)![0]).toMatchObject({ montos: false, total: null });
    expect(comprasConCola(undefined, [])).toBeUndefined();
    expect(comprasConCola(undefined, comprasEnCola(cola.envios))).toHaveLength(1);
  });
  it('landing puts it in the list and what came in on hers, before it leaves the queue', async () => {
    const client = new QueryClient();
    const suyas = comprasKey('u1', 'k1');
    client.setQueryData<ComprasLeidas>(suyas, { pages: [pagina([FILA])], pageParams: [null] });
    client.setQueryData<Insumos>(insumosKey('u1', 'k1'), insumos);
    const guardada = compraFrom({ ...FILA, id: 'c1' }) as Compra;
    await dibujarLlegada(client, cola.envios[0]!, guardada);
    await dibujarLlegada(client, cola.envios[0]!, { ...guardada, sePuedeQuitar: false });
    expect(client.getQueryData<ComprasLeidas>(suyas)?.pages[0]?.compras.map((c) => [c.id, c.sePuedeQuitar])).toEqual([['c1', false], ['c9', true]]);
    client.clear();
  });
});
