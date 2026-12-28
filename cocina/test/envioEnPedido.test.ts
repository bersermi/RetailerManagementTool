import { describe, expect, it } from 'vitest';

import { detalleDeVentasFrom } from '@/api/caja';
import { encolar, escribirCola, leerCola, llamadaDe, rechazoDePedido, VACIA, type Nuevo } from '@/api/cola';
import { pedidoNuevoOf, setOrderDeliveryArgs, takeOrderArgs, type Pedido } from '@/api/pedidos';
import { OTRA, SIN_DECIR, envioDe, faltaAlMinimo, llevarDe, zonasQueSalen, type Domicilio, type Llevar, type Zona } from '@/lib/domicilio';
import { conCancelado, conCambio, conDescuento, conEnvioDicho, conPagos, pedidoTomado, platillosDe, porDevolver, seLleva } from '@/lib/pedidos';
import { ticketDe } from '@/lib/ticket';
import { COMO_VA, cuentasDe, pedidoDe, renglonSuelto, type ComoVa } from '@/lib/vender';
import { ES } from '@/strings';

// ============================================================================
// WHAT ONE ORDER IS CHARGED FOR DELIVERING IT. Card 214 of the board, on `0152`.
// ============================================================================

const tarifa = (x: Partial<Domicilio> = {}): Domicilio => ({ lugarId: 'l', version: 'v', como: 'fijo', costo: 2500, minimo: null, gratisDesde: null, zonas: [], ...x });
const zonas: readonly Zona[] = [
  { id: 'c', colonia: 'Centro', costo: 2000 },
  { id: 'l', colonia: 'Lomas', costo: null },
  { id: 'k3', hasta: '3', costo: 3000 },
];
const dice = (x: Partial<Llevar> = {}): Llevar => ({ ...SIN_DECIR, ...x });
const en = new Date('2026-12-27T18:00:00.000Z');
const carro = [renglonSuelto('r1', 'Mole', 10000, 2)];
const va = (x: Partial<ComoVa> = {}): ComoVa => ({ ...COMO_VA, tipo: 'domicilio', ...x });

describe('what is proposed', () => {
  it('as she said she charges, and nothing known is to be said later', () => {
    expect(envioDe(tarifa(), dice(), 100)).toMatchObject({ costo: 2500, zona: null });
    expect(envioDe(tarifa({ como: 'gratis', costo: null }), dice(), 100).costo).toBe(0);
    for (const d of [undefined, tarifa({ como: null, costo: null }), tarifa({ como: 'cotizar', costo: null })]) expect(envioDe(d, dice(), 100)).toMatchObject({ costo: null, zona: null, raro: false });
  });
  it('by neighbourhood or distance, only the way she uses', () => {
    const d = tarifa({ como: 'colonia', zonas });
    expect(envioDe(d, dice(), 100).costo).toBeNull();
    expect(envioDe(d, dice({ zona: 'c' }), 100)).toMatchObject({ costo: 2000, zona: 'Centro' });
    expect(envioDe(d, dice({ zona: 'l' }), 100)).toMatchObject({ costo: null, zona: 'Lomas' });
    expect(envioDe(d, dice({ zona: 'k3' }), 100)).toMatchObject({ costo: null, zona: null });
    expect(envioDe(tarifa({ como: 'distancia', zonas }), dice({ zona: 'k3' }), 100)).toMatchObject({ costo: 3000, zona: ES.domicilio.hasta('3') });
  });
  it('one she does not have: its name if she writes it, and how much is hers to say', () => {
    const d = tarifa({ como: 'colonia', zonas });
    expect(envioDe(d, dice({ zona: OTRA, otra: '  Del   Valle ', costo: '40' }), 100)).toMatchObject({ costo: 4000, zona: 'Del Valle' });
    expect(envioDe(d, dice({ zona: OTRA }), 100)).toMatchObject({ costo: null, zona: null });
    // ⚠️ A name written before she chose another is not sent.
    expect(envioDe(d, dice({ zona: 'c', otra: 'Del Valle' }), 100).zona).toBe('Centro');
    expect(envioDe(tarifa(), dice({ zona: OTRA, otra: 'Del Valle' }), 100).zona).toBeNull();
  });
  it('free from so much, on the dishes alone; what is not known stays so', () => {
    const d = tarifa({ gratisDesde: 30000 });
    expect(envioDe(d, dice(), 29999)).toMatchObject({ costo: 2500, gratis: false });
    expect(envioDe(d, dice(), 30000)).toMatchObject({ costo: 0, gratis: true });
    expect(envioDe(d, dice({ costo: '10' }), 30000)).toMatchObject({ costo: 1000, gratis: false });
    expect(envioDe(tarifa({ como: 'colonia', zonas, gratisDesde: 100 }), dice({ zona: 'l' }), 30000).costo).toBeNull();
  });
  it('⚠️ what she writes stands; emptied is later, zero is for nothing, and what is not an amount is told', () => {
    expect(envioDe(tarifa(), dice({ costo: '12.50' }), 1).costo).toBe(1250);
    expect(envioDe(tarifa(), dice({ costo: ' ' }), 1)).toMatchObject({ costo: null, raro: false });
    expect(envioDe(tarifa(), dice({ costo: '0' }), 1).costo).toBe(0);
    expect(envioDe(tarifa(), dice({ costo: 'x' }), 1)).toMatchObject({ costo: null, raro: true });
  });
  it('the least she delivers says how much is missing', () => {
    expect([undefined, tarifa(), tarifa({ minimo: 15000 })].map((d) => faltaAlMinimo(d, 10000))).toEqual([0, 0, 5000]);
    expect(faltaAlMinimo(tarifa({ minimo: 10000 }), 10000)).toBe(0);
  });
  it('said again it starts from what was said', () => {
    const d = tarifa({ como: 'colonia', zonas });
    expect(llevarDe(d, null)).toBe(SIN_DECIR);
    expect(llevarDe(d, { costo: 2200, zona: 'Centro' })).toEqual({ zona: 'c', otra: '', costo: '22' });
    expect(llevarDe(d, { costo: null, zona: 'Del Valle' })).toEqual({ zona: OTRA, otra: 'Del Valle', costo: null });
    expect(envioDe(d, llevarDe(d, { costo: 2200, zona: 'Del Valle' }), 1)).toMatchObject({ costo: 2200, zona: 'Del Valle' });
  });
  it('with many she looks for one, and the one chosen is always in sight', () => {
    const muchas: Zona[] = Array.from({ length: 30 }, (_, i) => ({ id: String(i), colonia: i === 29 ? 'Álamos' : `Colonia ${i}`, costo: 1 }));
    expect(zonasQueSalen(muchas, null, '')).toHaveLength(8);
    expect(zonasQueSalen(muchas, null, 'alamos').map((z) => z.id)).toEqual(['29']);
    expect(zonasQueSalen(muchas, '3', 'alamos').map((z) => z.id)).toEqual(['3', '29']);
    expect(zonasQueSalen(zonas, null, 'nada')).toBe(zonas);
  });
});

describe('in the account', () => {
  it('⚠️ over the dishes, never in them: no discount takes any of it', () => {
    const c = cuentasDe(carro, va({ descuento: { cuanto: { porciento: 50 }, porque: 'x' } }), [], en, tarifa());
    expect(c).toMatchObject({ platillos: 10000, descuento: 10000, total: 12500, envio: { costo: 2500 } });
    expect(cuentasDe(carro, va({ descuento: { cuanto: { porciento: 100 }, porque: 'x' } }), [], en, tarifa()).total).toBe(2500);
  });
  it('only when she delivers it herself', () => {
    for (const tipo of ['llevar', 'aqui', 'telefono', 'app'] as const) expect(cuentasDe(carro, va({ tipo }), [], en, tarifa())).toMatchObject({ envio: null, total: 20000 });
  });
});

const nuevo = pedidoDe(carro, va({ paraLas: en }), { id: 'p1', folio: 'B1', en, envio: { id: 'e1', costo: 2500, zona: 'Centro' } });

describe('sent', () => {
  it('taken with it, for the hour they asked', () => {
    expect(nuevo).toMatchObject({ canal: 'telefono', comer: 'domicilio', paraLas: en.toISOString() });
    expect(takeOrderArgs('k', nuevo).p_order).toMatchObject({ eat: 'domicilio', delivery: { id: 'e1', fee: '25.00', area: 'Centro', at: en.toISOString() } });
    expect(takeOrderArgs('k', pedidoDe(carro, COMO_VA, { id: 'p', folio: null, en, envio: { id: 'e', costo: 1, zona: null } })).p_order).not.toHaveProperty('delivery');
  });
  it('⚠️ later is null, never zero', () => {
    expect(setOrderDeliveryArgs('k', 'p1', { id: 'e2', costo: null, zona: null }, en).p_delivery).toEqual({ id: 'e2', fee: null, area: null, at: en.toISOString() });
    expect(setOrderDeliveryArgs('k', 'p1', { id: 'e2', costo: 0, zona: null }, en).p_delivery).toMatchObject({ fee: '0.00' });
  });
  it('kept on the phone and read back', () => {
    expect(pedidoNuevoOf(JSON.parse(JSON.stringify(nuevo)))).toEqual(nuevo);
    expect(pedidoNuevoOf({ ...nuevo, envio: { id: 'e1', costo: 'x', zona: null } })).toBeNull();
    const dicho: Nuevo = { tipo: 'domicilio', usuario: 'u', cocina: 'k', reserva: 'p1:domicilio:e2', en, pedido: 'p1', envio: { id: 'e2', costo: 4000, zona: null } };
    const m = new Map<string, string>();
    const store = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) };
    escribirCola(store, encolar(VACIA, dicho), en);
    const { envios } = leerCola(store);
    expect(envios).toHaveLength(1);
    expect(envios.map((e) => llamadaDe(e))).toEqual([{ tipo: 'domicilio', args: setOrderDeliveryArgs('k', 'p1', { id: 'e2', costo: 4000, zona: null }, en) }]);
    expect(rechazoDePedido({ envios: [], rechazos: [{ usuario: 'u', cocina: 'k', reserva: 'p1:domicilio:e2', tipo: 'domicilio', falla: 'otra', en: en.toISOString() }] }, 'u', 'p1', en)).toBeDefined();
  });
});

describe('on its order, before the database answers', () => {
  const p: Pedido = pedidoTomado(nuevo);
  it('it owes the dishes and it', () => {
    expect(p).toMatchObject({ total: 22500, debe: 22500, envio: { costo: 2500, zona: 'Centro' } });
    expect(platillosDe(p)).toBe(20000);
    expect(seLleva(p)).toBe(true);
    expect([{ canal: 'rappi', comer: 'domicilio' }, { canal: 'telefono', comer: 'llevar' }].map(seLleva)).toEqual([false, false]);
  });
  it('said later, and said again: only the difference moves', () => {
    const tarde = conPagos(conEnvioDicho(p, { costo: null, zona: 'Centro' }), [{ id: 'y', metodo: 'efectivo', monto: 20000, propina: 0, recibido: null }]);
    expect(tarde).toMatchObject({ total: 20000, debe: 0 });
    const ya = conEnvioDicho(tarde, { costo: 4000, zona: 'Centro' });
    expect(ya).toMatchObject({ total: 24000, debe: 4000 });
    expect(conEnvioDicho(ya, { costo: 4000, zona: 'Centro' })).toEqual(ya);
    expect(porDevolver(conEnvioDicho(conPagos(ya, [{ id: 'z', metodo: 'efectivo', monto: 4000, propina: 0, recibido: null }]), { costo: 1000, zona: null })).monto).toBe(3000);
  });
  it('⚠️ a discount and more dishes leave it as it is, and cancelled it goes with the rest', () => {
    expect(conDescuento(p, { id: 'd', monto: 20000, porque: 'x', quita: false }).total).toBe(2500);
    expect(conCambio(p, { agrega: [renglonSuelto('r2', 'Agua', 1500, 1)], quita: [] })).toMatchObject({ total: 24000, debe: 24000 });
    const c = conCancelado(p, 'x', en);
    expect(c).toMatchObject({ total: 0, debe: 0 });
    expect(conEnvioDicho(c, { costo: 1, zona: null })).toBe(c);
    expect(platillosDe(c)).toBe(0);
  });
  it('⚠️ the ticket says how much and never to where', () => {
    const t = ticketDe('Mari', p);
    expect(t).toContainEqual({ k: 'chica', texto: ES.ticket.envio, monto: '$25' });
    expect(t).toContainEqual({ k: 'chica', texto: ES.pedidos.subtotal, monto: '$200' });
    expect(JSON.stringify(t)).not.toContain('Centro');
    expect(ticketDe('Mari', conEnvioDicho(p, { costo: null, zona: 'Centro' }))).toContainEqual({ k: 'chica', texto: ES.ticket.envio, monto: ES.ticket.porVer });
    expect(JSON.stringify(ticketDe('Mari', { ...p, envio: null, total: 20000, debe: 20000 }))).not.toContain(ES.ticket.envio);
  });
});

it('the numbers say it apart, and an answer from before says none', () => {
  const de = { sales: 1, days: [], hours: [], dishes: [] };
  expect(detalleDeVentasFrom({ ...de, delivery: { orders: 2, fees: '57.50' } })?.envios).toEqual({ pedidos: 2, monto: 5750 });
  expect(detalleDeVentasFrom({ ...de, delivery: { orders: 0, fees: '0.00' } })?.envios).toBeNull();
  expect(detalleDeVentasFrom(de)?.envios).toBeNull();
});
