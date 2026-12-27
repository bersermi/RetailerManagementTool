import { describe, expect, it } from 'vitest';

import { escribirCola, encolar, leerCola, VACIA } from '@/api/cola';
import { pedidoFrom, pedidoNuevoOf, takeOrderArgs, type MesaDePedido, type PagoNuevo } from '@/api/pedidos';
import { enUso, type LoQueUsa, type Servicio } from '@/api/servicios';
import { elegibles, filasDe } from '@/lib/loQueUsas';
import { pedidoTomado, tituloDe } from '@/lib/pedidos';
import { mesaDePedido, conPedidos, deMesas, gruposDe, salaCon } from '@/lib/sala';
import { COMO_VA, pedidoDe, renglonSuelto, repartir } from '@/lib/vender';

// ============================================================================
// ORDERING AND CHARGING FROM A TABLE. Card 197 of the board, on `0134`.
// ============================================================================

const en = new Date('2026-12-27T20:00:00Z');
const mesa: MesaDePedido = { sentada: 's1', mesa: 'm4', desde: '2026-12-27T19:30:00.000Z' };
const carro = [renglonSuelto('r1', 'Mole', 12550, 1)];
const nuevo = (m: MesaDePedido | null = mesa) => pedidoDe(carro, COMO_VA, { id: 'p1', folio: null, en, mesa: m });

const NADA = { tomas: new Set<string>(), cancelas: new Set<string>() };

describe('an order for a table', () => {
  it('goes with its people, eaten there, and says when they sat down: it may arrive before the tap that seated them', () => {
    const { p_order } = takeOrderArgs('k', nuevo());
    expect(p_order).toMatchObject({ channel: 'mesa', eat: 'aqui', sitting: { id: 's1', table_id: 'm4', opened_at: mesa.desde } });
  });
  it('⚠️ any other sale is sent as it always was: a database with no tables is never told of one', () => {
    const { p_order } = takeOrderArgs('k', nuevo(null));
    expect(p_order).not.toHaveProperty('sitting');
    expect(p_order).toMatchObject({ channel: 'mostrador', eat: 'llevar' });
  });
  it('waits on the phone with its table, and one that is not whole is not read', () => {
    const guardado = new Map<string, string>();
    const store = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) };
    escribirCola(store, encolar(VACIA, { tipo: 'toma', usuario: 'u', cocina: 'k', reserva: 'p1', en, nuevo: nuevo() }), en);
    const [e] = leerCola(store).envios;
    expect(e?.tipo === 'toma' && e.nuevo.mesa).toEqual(mesa);
    expect(pedidoNuevoOf({ ...nuevo(), mesa: { sentada: 's1' } })).toBeNull();
  });
  it('is at its table before it is sent, and never counted twice when the database has it', () => {
    const sala = salaCon([], [{ paso: { que: 'abrir', sentada: 's1', lugarId: 'l', mesas: ['m4'], personas: 2 }, en }]);
    const p = pedidoTomado(nuevo());
    const [antes] = gruposDe(conPedidos(sala, deMesas([p], { ...NADA, tomas: new Set(['p1']) })));
    const [ya] = gruposDe(conPedidos(sala.map((s) => ({ ...s, pedidos: 1, total: 12550, debe: 12550, esperan: 1 })), deMesas([p], NADA)));
    expect([antes?.pedidos, antes?.debe, ya?.pedidos, ya?.debe]).toEqual([1, 12550, 1, 12550]);
    expect(deMesas([pedidoTomado(nuevo(null))], NADA)).toEqual([]);
  });
  it('is named by its table while it has no name of its own', () => {
    const p = { ...pedidoTomado(nuevo()), folio: '7' };
    expect([tituloDe(p, 'Mesa 4'), tituloDe({ ...p, nombre: 'Ana' }, 'Mesa 4'), tituloDe(p)]).toEqual(['7 · Mesa 4', '7 · Ana', '7 · Mesa']);
  });
  it('the database says whose table it is, and one before `0134` says nothing', () => {
    const fila = { id: 'p1', day: '2026-12-27', folio: '7', channel: 'mesa', eat: 'aqui', label: null, note: null, state: 'tomado', due_at: null, taken_at: en.toISOString(), ready_at: null, delivered_at: null, taken_by: null, total: '0.00', lines: [] };
    expect(pedidoFrom({ ...fila, sitting_id: 's1' })?.sentada).toBe('s1');
    expect(pedidoFrom(fila)?.sentada).toBeNull();
  });
  it('once they left it still says whose table it was; while they sit, where they sit now', () => {
    const fila = { id: 'p1', day: '2026-12-27', folio: '7', channel: 'mesa', eat: 'aqui', label: null, note: null, state: 'tomado', due_at: null, taken_at: en.toISOString(), ready_at: null, delivered_at: null, taken_by: null, total: '0.00', lines: [] };
    const dicha = (de: object, ahora = new Map<string, string>()) => mesaDePedido(pedidoFrom({ ...fila, ...de })!, ahora);
    expect(dicha({ sitting_id: 's1', sitting_tables: ['4', '5'] })).toBe('Mesa 4 y Mesa 5');
    expect(dicha({ sitting_id: 's1', sitting_tables: ['4'] }, new Map([['s1', 'Mesa 9']]))).toBe('Mesa 9');
    expect([dicha({ sitting_id: 's1' }), dicha({ sitting_id: null, sitting_tables: null })]).toEqual([null, null]);
  });
});

describe('charging a whole table', () => {
  let n = 0;
  const id = () => `q${(n += 1)}`;
  const pago = (algo: Partial<PagoNuevo>): PagoNuevo => ({ id: 'q0', metodo: 'efectivo', monto: 0, propina: 0, recibido: null, ...algo });
  const deben = [{ id: 'a', debe: 10001 }, { id: 'b', debe: 0 }, { id: 'c', debe: 4999 }, { id: 'd', debe: -500 }];

  it('⚠️ each order is paid on its own, the parts are the whole, and the change is the one that was said', () => {
    const partes = repartir(pago({ monto: 15000, propina: 1500, recibido: 20000 }), deben, id);
    expect(partes.map((p) => [p.pedido, p.pago.monto, p.pago.propina, p.pago.recibido])).toEqual([['a', 10001, 0, 10001], ['c', 4999, 1500, 9999]]);
    expect(new Set(partes.map((p) => p.pago.id)).size).toBe(2);
    const cambio = partes.reduce((s, p) => s + (p.pago.recibido ?? 0) - p.pago.monto - p.pago.propina, 0);
    expect(cambio).toBe(20000 - 15000 - 1500);
  });
  it('in parts, the oldest order first; with no bill, none is invented', () => {
    expect(repartir(pago({ monto: 12000 }), deben, id).map((p) => [p.pedido, p.pago.monto, p.pago.recibido])).toEqual([['a', 10001, null], ['c', 1999, null]]);
    expect(repartir(pago({ monto: 5000, propina: 500 }), deben, id).map((p) => [p.pedido, p.pago.monto, p.pago.propina])).toEqual([['a', 5000, 500]]);
  });
});

describe('the tables and the kitchen’s screen, among what she uses', () => {
  const usa = (...on: Servicio[]): LoQueUsa => ({ elecciones: Object.fromEntries(on.map((s) => [s, { estado: 'on' as const, desde: en }])), ofrecidos: ['pedidos', 'caja', 'mesas', 'comandas'], proximamente: false, pedidosDeMenu: 0 });
  it('⚠️ are offered once she takes orders, never before', () => {
    expect(elegibles(usa())).toEqual(['pedidos', 'caja']);
    expect(elegibles(usa('pedidos'))).toEqual(['pedidos', 'caja', 'mesas', 'comandas']);
  });
  it('go with her orders and come back as she left them', () => {
    expect(enUso(usa('mesas', 'comandas'))).toEqual([]);
    expect(enUso(usa('pedidos', 'mesas'))).toEqual(['pedidos', 'mesas']);
    expect(filasDe(usa('pedidos', 'mesas')).find((f) => f.servicio === 'mesas')?.abre).toBe('/mesas');
  });
});
