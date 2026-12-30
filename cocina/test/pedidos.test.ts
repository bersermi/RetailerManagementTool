// Card 137: her orders, between the phone and `0114` (`@/api/pedidos`), and what *Pedidos* draws (`@/lib/pedidos`). The
// database's half is `supabase/tests/0114_…`, and the two together `docs/checks/137-orders-contract.sh`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import type { PedidoEnCola } from '@/api/cola';
import { dibujarLlegada } from '@/api/llegada';
import { ESTADOS_DE_PEDIDO, kitchenOrdersArgs, pedidoFrom, pedidosFrom, pedidosKey, setOrderStateArgs, type EstadoDePedido, type Pedido, type Pedidos, METODOS } from '@/api/pedidos';
import type { LoQueUsa } from '@/api/servicios';
import type { Orden } from '@/lib/apartados';
import {
  ayerDe, canalTexto, canalesDe, conDias, conEstado, cuandoTexto, delCanal, historiaDe, hoyDePedidos, losDeHoy, partesDePedidos, pedidosConCola, pedidosEnVivo, pideTexto, resumenDePedido, sigueDe, tituloDe, usaPedidos,
  conCambio, conCancelado, conDescuento, comoSeDevuelve, conDevolucion, devolucionesDe, losPorCobrar, porDevolver, quitarDe,
  apartadosDelDia, deApartado, filaDePedido, quitadoTexto,
} from '@/lib/pedidos';

const sql = readFileSync(join(__dirname, '../../supabase/migrations/0114_a_kitchens_orders.sql'), 'utf8');
const HOY = '2026-12-27';
const las = (h: number, min = 0, dia = 27) => new Date(2026, 11, dia, h, min);

const LINEA = {
  id: 'l1', dish_id: 'd1', size_id: null, name: 'Chilaquiles', size: 'Grande', price: '90.00', quantity: 2, note: 'Sin cebolla', total: '204.00',
  choices: [{ option_id: 'o1', group: 'Salsa', name: 'Verdes', extra_price: '0.00' }, { option_id: null, group: 'Extras', name: 'Huevo', extra_price: '12.00' }],
};
const FILA = {
  id: 'p1', location_id: 'x', day: HOY, folio: '38', channel: 'telefono', eat: 'llevar', label: 'Ana', note: null, state: 'tomado',
  due_at: las(14, 30).toISOString(), taken_at: las(13, 5).toISOString(), preparing_at: null, ready_at: null, delivered_at: null, taken_by: 'Mari', total: '204.00', lines: [LINEA],
};
const RESPUESTA = { offered: true, today: HOY, day: HOY, orders: [FILA] };

const pedido = (id: string, parte: Partial<Pedido> = {}): Pedido => ({ ...(pedidoFrom({ ...FILA, id, folio: id }) as Pedido), ...parte });
const leidos = (...pedidos: Pedido[]): Pedidos => ({ seOfrecen: true, hoy: HOY, pedidos });
const toque = (id: string, estado: EstadoDePedido, en: Date): PedidoEnCola => ({ tipo: 'pedido', usuario: 'u1', cocina: 'k1', reserva: `${id}:${estado}`, en: en.toISOString(), version: 1, pedido: id, estado });

describe('the answer read', () => {
  it('one order whole, its money in centavos', () => {
    const p = pedidosFrom(RESPUESTA)?.pedidos[0];
    expect(p).toMatchObject({ folio: '38', nombre: 'Ana', estado: 'tomado', total: 20400, tomadoPor: 'Mari', paraLas: las(14, 30), entregadoEn: null });
    expect(p?.renglones[0]).toEqual({ id: 'l1', platillo: 'd1', tamanoId: null, nombre: 'Chilaquiles', tamano: 'Grande', precio: 9000, cantidad: 2, nota: 'Sin cebolla', total: 20400, cancelado: false, cambiado: false, porque: null,
      elecciones: [{ opcion: 'o1', grupo: 'Salsa', nombre: 'Verdes', extra: 0 }, { opcion: null, grupo: 'Extras', nombre: 'Huevo', extra: 1200 }] });
  });

  it('⚠️ a state, a channel or a key it does not know never loses the list', () => {
    const p = pedidosFrom({ ...RESPUESTA, algo: 1, orders: [{ ...FILA, state: 'en_camino', channel: 'dron', eat: 'parado', cancelled_by: 7 }] })?.pedidos[0];
    expect([p?.estado, p && sigueDe(p), p && canalTexto(p.canal)]).toEqual(['otro', null, 'Otro']);
    expect(p && cuandoTexto(p, HOY)).toBe('13:05 · Otro · para las 14:30');
  });

  it('card 136: a cancelled order asks nothing of her and is not counted; a line taken off is not in its summary', () => {
    const leido = pedidosFrom({ ...RESPUESTA, orders: [{ ...FILA, state: 'cancelado' }, { ...FILA, id: 'p2', lines: [{ ...LINEA, cancelled_at: FILA.taken_at }, { ...LINEA, id: 'l2', name: 'Tamal', cancelled_at: null }] }] })!;
    const [cancelado, cambiado] = leido.pedidos;
    expect([cancelado!.estado, sigueDe(cancelado!), resumenDePedido(cancelado!), resumenDePedido(cambiado!)]).toEqual(['cancelado', null, '2 Chilaquiles', '2 Tamal']);
    expect(pedidosEnVivo(leido, las(14))).toMatchObject({ valor: '1 por entregar', detalle: '1 pedido hoy' });
  });

  it('a field it needs and cannot read is the whole answer unread', () => {
    const malos: unknown[] = [
      null, [], {}, { ...RESPUESTA, today: 'hoy' }, { ...RESPUESTA, orders: null }, { ...RESPUESTA, offered: 1 },
      { ...RESPUESTA, orders: [{ ...FILA, total: 204 }] }, { ...RESPUESTA, orders: [{ ...FILA, taken_at: null }] }, { ...RESPUESTA, orders: [{ ...FILA, lines: [{ ...LINEA, total: null }] }] },
    ];
    for (const malo of malos) expect(pedidosFrom(malo)).toBeUndefined();
  });

  it('asks by the names of `0114`, and leaves the day out for today', () => {
    expect(sql).toMatch(/function public\.kitchen_orders\(p_workspace_id uuid, p_day date default null\)/);
    expect(sql).toMatch(/function public\.set_order_state\(p_workspace_id uuid, p_order_id uuid, p_state text, p_at timestamptz default null\)/);
    expect(kitchenOrdersArgs('k', null)).toEqual({ p_workspace_id: 'k' });
    expect(kitchenOrdersArgs('k', '2026-12-26')).toEqual({ p_workspace_id: 'k', p_day: '2026-12-26' });
    expect(setOrderStateArgs('k', 'p', 'listo', las(13))).toEqual({ p_workspace_id: 'k', p_order_id: 'p', p_state: 'listo', p_at: las(13).toISOString() });
    expect(sql).toContain(`p_state not in (${ESTADOS_DE_PEDIDO.map((e) => `'${e}'`).join(', ')})`);
    for (const canal of ['mostrador', 'telefono', 'mesa', 'web', 'uber_eats', 'rappi', 'didi']) {
      expect(sql).toContain(`'${canal}'`);
      expect(canalTexto(canal)).not.toBe('Otro');
    }
  });
});

describe('her tap', () => {
  it('moves it as the database does: a moment kept stays, going back clears what came after', () => {
    const listo = conEstado(pedido('1'), 'listo', las(13, 20));
    expect([listo.estado, listo.listoEn]).toEqual(['listo', las(13, 20)]);
    const dado = conEstado(listo, 'entregado', las(13, 40));
    expect([dado.listoEn, dado.entregadoEn]).toEqual([las(13, 20), las(13, 40)]);
    expect(conEstado(dado, 'listo', las(13, 41))).toMatchObject({ estado: 'listo', listoEn: las(13, 20), entregadoEn: null });
    expect(conEstado(dado, 'preparando', las(13, 41))).toMatchObject({ listoEn: null, entregadoEn: null });
    // A phone whose clock is behind never hands over an order before it was taken.
    expect(conEstado(pedido('1'), 'entregado', las(12)).entregadoEn).toEqual(las(13, 5));
  });

  it('is laid over the read while it waits, the latest last whatever its place in the queue', () => {
    const con = pedidosConCola(leidos(pedido('1'), pedido('2')), [toque('1', 'listo', las(13, 30)), toque('1', 'entregado', las(13, 20)), toque('x', 'listo', las(13))]);
    expect(con.pedidos.map((p) => p.estado)).toEqual(['listo', 'tomado']);
  });

  it('⚠️ landed, what stands is what the database answered, in today’s list and in the day’s', async () => {
    const client = new QueryClient();
    const claves = [pedidosKey('u1', 'k1'), pedidosKey('u1', 'k1', '2026-12-26')];
    for (const key of claves) client.setQueryData(key, leidos(pedido('1'), pedido('2')), { updatedAt: 1000 });
    await dibujarLlegada(client, toque('1', 'listo', las(14)), pedido('1', { estado: 'entregado' }));
    for (const key of claves) {
      expect(client.getQueryData<Pedidos>(key)?.pedidos.map((p) => p.estado)).toEqual(['entregado', 'tomado']);
      expect(client.getQueryState(key)?.dataUpdatedAt).toBe(1000);
    }
    client.clear();
  });

  it('one step at a time, and none after it is handed over', () => {
    expect([...ESTADOS_DE_PEDIDO, 'otro' as const].map((estado) => sigueDe(pedido('1', { estado })))).toEqual(['preparando', 'listo', 'entregado', null, null]);
  });
});

describe('the list', () => {
  it('what is still to hand over first, the longest waiting on top; under it what was, the latest first', () => {
    const { pendientes, yaEstan } = partesDePedidos([
      pedido('3', { tomadoEn: las(13), paraLas: null }), pedido('1', { tomadoEn: las(12), paraLas: null, estado: 'listo' }), pedido('2', { tomadoEn: las(11), paraLas: las(12, 30) }),
      pedido('a', { estado: 'entregado', entregadoEn: las(12, 30) }), pedido('b', { estado: 'entregado', entregadoEn: las(12, 50) }),
    ].map(filaDePedido));
    // One asked for a later hour takes its turn at that hour.
    expect([pendientes.map((p) => p.id), yaEstan.map((p) => p.id)]).toEqual([['1', '2', '3'], ['b', 'a']]);
  });

  it('a list read yesterday, opened today with no signal, keeps only what was never handed over', () => {
    const l = leidos(pedido('1', { estado: 'entregado' }), pedido('2'));
    expect(losDeHoy(l, hoyDePedidos(l, las(23))).map((p) => p.id)).toEqual(['1', '2']);
    expect(losDeHoy(l, hoyDePedidos(l, las(8, 0, 28))).map((p) => p.id)).toEqual(['2']);
    expect([ayerDe('2027-01-01'), ayerDe('2026-03-01')]).toEqual(['2026-12-31', '2026-02-28']);
  });

  it('a kitchen of few orders chooses nothing; with more, only among the channels the day has, the apps together', () => {
    const seis = ['mostrador', 'rappi', 'telefono', 'uber_eats', 'mostrador', 'mostrador'].map((canal, i) => pedido(String(i), { canal }));
    expect(canalesDe(seis.slice(0, 5))).toEqual([]);
    expect(canalesDe(seis)).toEqual(['todos', 'mostrador', 'telefono', 'apps']);
    expect(canalesDe(seis.map((p) => ({ ...p, canal: 'mostrador' })))).toEqual([]);
    expect(delCanal(seis, 'apps').map((p) => p.id)).toEqual(['1', '3']);
    expect([conDias(3, false), conDias(0, false), conDias(6, false), conDias(3, true)]).toEqual([false, true, true, true]);
  });
});

describe('an apartado in the list (card 138)', () => {
  const orden = (id: string, parte: Partial<Orden> = {}): Orden => ({
    id, ofertaId: 'o', codigo: '472', dia: HOY, hora: las(14, 30), guardadaHasta: las(15), creadaEn: las(9), pago: 'efectivo', comer: 'llevar', cobroCentavos: 6500, desechablesCentavos: 0,
    platos: [{ lineaDeOferta: 1, nombre: 'Mole con arroz', sorpresa: false, cantidad: 1, precioCentavos: 6500, desechableCentavos: null }],
    canceladaEn: null, canceladaPorLaCocina: false, entregadaEn: null, recogidaEn: null, estado: 'apartado', vecino: { nombre: 'Beto R.', calificacion: null }, pulgar: null, calificarHasta: null, entregaEn: null, ...parte,
  });
  const dado = { estado: 'recogido', entregadaEn: las(13), entregaEn: las(13), calificarHasta: las(15, 0, 28) } as const;

  it('takes its place among the orders by its hour, and the channels name it', () => {
    const filas = [pedido('1', { paraLas: null }), pedido('2', { tomadoEn: las(14, 40), paraLas: null })].map(filaDePedido).concat(apartadosDelDia([orden('w'), orden('x', dado)], HOY, las(14), true));
    const { pendientes, yaEstan } = partesDePedidos(filas);
    expect([pendientes.map((f) => f.id), yaEstan.map((f) => f.id)]).toEqual([['1', 'w', '2'], ['x']]);
    expect(canalesDe([...filas, ...filas])).toEqual(['todos', 'telefono', 'wera']);
    expect(delCanal(filas, 'wera').map((f) => f.id)).toEqual(['w', 'x']);
  });

  it('⚠️ only the day’s: tomorrow’s wait in Apartados, one still to hand over at midnight stays', () => {
    const todas = [orden('hoy'), orden('manana', { dia: '2026-12-28', hora: las(14, 0, 28), guardadaHasta: las(15, 0, 28) }), orden('noche', { dia: '2026-12-26' }), orden('ayer', { ...dado, dia: '2026-12-26', entregaEn: las(13, 0, 26), entregadaEn: las(13, 0, 26) })];
    expect(apartadosDelDia(todas, HOY, las(14), true).map((f) => f.id)).toEqual(['hoy', 'noche']);
    expect(apartadosDelDia(todas, '2026-12-26', las(14), false).map((f) => f.id)).toEqual(['noche', 'ayer']);
  });

  it('says its code, whose it is and its hour; rating it is not asked here', () => {
    expect(deApartado(orden('w'), las(14))).toMatchObject({ titulo: '472 · Beto R.', cuando: 'Wera · para llevar · para las 14:30', que: '1 Mole con arroz', total: '$65', marca: { texto: 'Por entregar' } });
    expect(deApartado(orden('w', { ...dado, vecino: null }), las(14))).toMatchObject({ titulo: '472 · Wera', cuando: 'para llevar · para las 14:30', marca: { texto: 'Entregado' } });
  });

  it('⚠️ is not counted again on Hoy, nor moved from this list', () => {
    const hoy = readFileSync(join(__dirname, '../src/app/(cocina)/(tabs)/index.tsx'), 'utf8');
    expect(hoy).toContain('pedidosEnVivo(');
    expect(hoy).not.toContain('apartadosDelDia');
    expect(readFileSync(join(__dirname, '../src/app/(cocina)/pedidos.tsx'), 'utf8')).not.toMatch(/useEntregar|handOver/);
  });
});

describe('what was cancelled (card 136)', () => {
  it('says when, who and why, of the order and of a line', () => {
    const p = pedido('1', pedidoFrom({ ...FILA, state: 'cancelado', cancelled_at: las(13, 50).toISOString(), cancelled_by: 'Mari', cancel_reason: 'Se fue', lines: [{ ...LINEA, cancelled_at: FILA.taken_at, cancel_reason: 'Era de pollo', replaced_by: 'l2' }, { ...LINEA, id: 'l3', cancelled_at: FILA.taken_at }, LINEA] }));
    expect(historiaDe(p)).toEqual(['Lo tomó Mari', 'Cancelado a las 13:50 por Mari · Se fue']);
    expect(p.renglones.map(quitadoTexto)).toEqual(['Cambiado · Era de pollo', 'Cancelado', null]);
  });
});

describe('the words', () => {
  it('of a row', () => {
    const p = pedido('38');
    expect([tituloDe(p), tituloDe({ ...p, nombre: null })]).toEqual(['38 · Ana', '38 · Teléfono']);
    expect(cuandoTexto(p, HOY)).toBe('13:05 · Teléfono · para llevar · para las 14:30');
    expect(cuandoTexto({ ...p, nombre: null, paraLas: null }, '2026-12-28')).toBe('Ayer 13:05 · para llevar');
    expect(cuandoTexto({ ...p, nombre: null, paraLas: null }, '2026-12-30')).toBe('Dom 27 13:05 · para llevar');
    // ⚠️ For another day it says which: a rosca for the 6th is not today's at nine.
    expect(cuandoTexto({ ...p, nombre: 'Ana', paraLas: new Date(2027, 0, 6, 9, 0) }, p.dia)).toContain('para el Mié 6 de enero, 9:00');
    expect(resumenDePedido(p)).toBe('2 Chilaquiles');
    expect(pideTexto(p.renglones[0]!)).toBe('Grande · Verdes · Huevo + $12');
    expect(pideTexto({ ...p.renglones[0]!, tamano: null, elecciones: [] })).toBeNull();
    expect(historiaDe({ ...p, listoEn: las(13, 20), entregadoEn: las(13, 40) })).toEqual(['Lo tomó Mari', 'Listo a las 13:20', 'Entregado a las 13:40']);
  });

  it('of its tile on Hoy', () => {
    const deAyer = pedido('9', { dia: '2026-12-26' });
    expect(pedidosEnVivo(leidos(), las(9))).toEqual({ valor: 'Ninguno por entregar', detalle: 'Todavía no hay pedidos hoy', porHacer: false, accion: { etiqueta: 'Vender', abre: '/vender', icono: 'cash-register' } });
    expect(pedidosEnVivo(leidos(deAyer, pedido('1'), pedido('2', { estado: 'entregado' })), las(14))).toMatchObject({ valor: '2 por entregar', detalle: '2 pedidos hoy' });
  });
});

describe('who sees it', () => {
  const usa = (estado: 'on' | 'off', ofrecido = true): LoQueUsa => ({ elecciones: { pedidos: { estado, desde: las(9) } }, ofrecidos: ofrecido ? ['pedidos'] : [], proximamente: false, pedidosDeMenu: 0 });
  it('a kitchen that turned it on, while Wera offers it — nobody else, and nothing is asked for them', () => {
    expect([usaPedidos(usa('on')), usaPedidos(usa('off')), usaPedidos(usa('on', false)), usaPedidos(undefined), usaPedidos(usa('on'), ['tarjeta'])]).toEqual([true, false, false, false, false]);
    const hoy = readFileSync(join(__dirname, '../src/app/(cocina)/(tabs)/index.tsx'), 'utf8');
    expect(hoy).toContain('usePedidos(kitchen.id, { activa: usaPedidos(servicios.data) })');
  });
});

describe('put right (cards 136 and 142), as the phone draws it before the database answers', () => {
  const ids = () => {
    let n = 0;
    return () => `n${(n += 1)}`;
  };
  const PAGO = { id: 'y1', devuelve: null, metodo: 'tarjeta', monto: 20400, propina: 2000, recibido: null };
  const cobrado = () => pedido('1', { debe: 0, pagos: [PAGO] });

  it('⚠️ some of a line taken off: what is left takes its place, and nothing is made again', () => {
    const p = { ...cobrado(), estado: 'entregado' as const, entregadoEn: las(14) };
    const cambio = quitarDe(p.renglones[0]!, 1, 'Ya no había', 'l9');
    expect(cambio.quita).toEqual([{ id: 'l1', porque: 'Ya no había', por: 'l9' }]);
    const q = conCambio(p, cambio);
    expect([q.estado, q.total, q.debe]).toEqual(['entregado', 10200, -10200]);
    expect(q.renglones.map((r) => [r.id, r.cantidad, r.total, quitadoTexto(r)])).toEqual([['l1', 2, 20400, 'Cambiado · Ya no había'], ['l9', 1, 10200, null]]);
    expect(conCambio(q, cambio)).toEqual(q);
  });

  it('all of it taken off; something added is made again', () => {
    const p = pedido('1', { estado: 'listo', listoEn: las(14), debe: 20400 });
    const todo = quitarDe(p.renglones[0]!, 2, 'x', 'l9');
    expect(todo).toEqual({ agrega: [], quita: [{ id: 'l1', porque: 'x', por: null }] });
    const mas = conCambio(p, { agrega: [{ id: 'l2', platillo: null, tamanoId: null, nombre: 'Pan', tamano: null, precio: 1500, cantidad: 2, nota: null, elecciones: [] }], quita: [] });
    expect([mas.estado, mas.listoEn, mas.total, mas.debe]).toEqual(['preparando', null, 23400, 23400]);
  });

  it('a discount never goes under nothing, and taken back it counts for nothing', () => {
    const d = { id: 'd1', monto: 99900, porque: 'Cortesía', quita: false };
    const p = conDescuento(cobrado(), d);
    expect([p.total, p.debe]).toEqual([0, -20400]);
    expect(conDescuento(p, d)).toEqual(p);
    const q = conDescuento(p, { ...d, quita: true });
    expect([q.total, q.debe, q.descuentos[0]?.quitado]).toEqual([20400, 0, true]);
  });

  it('⚠️ money is given back from the latest payment, never more than is left of each, and the tip only of one cancelled', () => {
    const p = pedido('1', { debe: 0, pagos: [{ ...PAGO, monto: 15000 }, { ...PAGO, id: 'y2', metodo: 'efectivo', monto: 5400, propina: 0 }] });
    const rebajado = conDescuento(p, { id: 'd1', monto: 6000, porque: 'Se tardó', quita: false });
    expect(porDevolver(rebajado)).toEqual({ monto: 6000, propina: 0 });
    const suyas = devolucionesDe(rebajado, 'efectivo', true, ids());
    expect(suyas.map((d) => [d.pago, d.monto, d.propina, d.porque])).toEqual([['y2', 5400, 0, 'Se tardó'], ['y1', 600, 0, 'Se tardó']]);
    const listo = suyas.reduce(conDevolucion, rebajado);
    expect([listo.debe, porDevolver(listo).monto, devolucionesDe(listo, 'efectivo', true, ids())]).toEqual([0, 0, []]);
    const cancelado = conCancelado(listo, 'Se fue', las(15));
    expect(porDevolver(cancelado)).toEqual({ monto: 14400, propina: 2000 });
    expect(devolucionesDe(cancelado, 'tarjeta', true, ids()).map((d) => [d.pago, d.monto, d.propina, d.porque])).toEqual([['y1', 14400, 2000, 'Se fue']]);
    expect(devolucionesDe(cancelado, 'tarjeta', false, ids())[0]?.propina).toBe(0);
  });

  // The walk of 2026-12-27: $60 in cash and $25 by card, and $70 given back all on the card.
  describe('⚠️ paid in two ways, each part goes back the way it came', () => {
    const y = (id: string, metodo: string, monto: number, propina = 0) => ({ ...PAGO, id, metodo, monto, propina, recibido: null });
    const p = (propina = 0) => pedido('1', { total: 8500, debe: 0, renglones: [{ ...pedido('1').renglones[0]!, precio: 8500, cantidad: 1, elecciones: [], total: 8500 }], pagos: [y('y1', 'efectivo', 6000, propina), y('y2', 'tarjeta', 2500)] });
    const rebaja = (monto: number, propina = 0) => conDescuento(p(propina), { id: 'd', monto, porque: 'x', quita: false });
    /** What each way comes to once it is given back, its tips in it: the till's cash, the card's sales, all. */
    const queda = (de: Pedido, como: Parameters<typeof devolucionesDe>[1], propina = true) => {
      const fin = devolucionesDe(de, como, propina, ids()).reduce(conDevolucion, de);
      const en = (m: string) => fin.pagos.filter((x) => x.metodo === m).reduce((n, x) => n + (x.devuelve === null ? 1 : -1) * (x.monto + x.propina), 0);
      expect(fin.debe).toBe(0);
      return [en('efectivo'), en('tarjeta'), en('efectivo') + en('tarjeta')];
    };

    it('$70 off: $25 to the card and $45 in cash, or all of it in cash; never all on the card', () => {
      const de = rebaja(7000);
      expect(comoSeDevuelve(de, true)).toEqual({ cadaUno: [{ metodo: 'efectivo', monto: 4500 }, { metodo: 'tarjeta', monto: 2500 }], de: null, metodos: ['efectivo', 'transferencia'] });
      expect(devolucionesDe(de, null, true, ids()).map((d) => [d.pago, d.metodo, d.monto])).toEqual([['y2', 'tarjeta', 2500], ['y1', 'efectivo', 4500]]);
      expect([queda(de, null), queda(de, 'efectivo')]).toEqual([[1500, 0, 1500], [-1000, 2500, 1500]]);
    });

    it('cancelled with a tip: nothing is left either way, and the tip kept stays where it was left', () => {
      const de = conCancelado(p(1000), 'Se fue', las(15));
      expect(comoSeDevuelve(de, true)).toMatchObject({ cadaUno: [{ metodo: 'efectivo', monto: 7000 }, { metodo: 'tarjeta', monto: 2500 }], metodos: ['efectivo', 'transferencia'] });
      expect([queda(de, null), queda(de, null, false), queda(de, 'efectivo')]).toEqual([[0, 0, 0], [1000, 0, 1000], [-2500, 2500, 0]]);
    });

    it('what fits in one payment: that one’s way, or the other’s against its own payment', () => {
      const de = rebaja(2000);
      expect(comoSeDevuelve(de, true)).toEqual({ cadaUno: null, de: 'tarjeta', metodos: METODOS });
      expect(devolucionesDe(de, 'efectivo', true, ids()).map((d) => [d.pago, d.metodo, d.monto])).toEqual([['y1', 'efectivo', 2000]]);
      expect([queda(de, 'tarjeta'), queda(de, 'efectivo')]).toEqual([[6000, 500, 6500], [4000, 2500, 6500]]);
    });

    it('paid one way, it goes back that way; a card never gives back what was cash', () => {
      const de = conDescuento(pedido('1', { debe: 0, pagos: [y('y1', 'efectivo', 20400)] }), { id: 'd', monto: 1000, porque: 'x', quita: false });
      expect(comoSeDevuelve(de, true)).toEqual({ cadaUno: null, de: 'efectivo', metodos: ['efectivo', 'transferencia'] });
    });
  });

  it('one to give back is in what is not squared', () => {
    expect(losPorCobrar(leidos(pedido('1', { debe: -100 }), pedido('2', { debe: 0 })), undefined).map((p) => p.id)).toEqual(['1']);
  });
});
