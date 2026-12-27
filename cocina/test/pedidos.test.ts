// Card 137: her orders, between the phone and `0114` (`@/api/pedidos`), and what *Pedidos* draws (`@/lib/pedidos`). The
// database's half is `supabase/tests/0114_…`, and the two together `docs/checks/137-orders-contract.sh`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { QueryClient } from '@tanstack/react-query';
import { describe, expect, it } from 'vitest';

import type { PedidoEnCola } from '@/api/cola';
import { dibujarLlegada } from '@/api/llegada';
import { ESTADOS_DE_PEDIDO, kitchenOrdersArgs, pedidoFrom, pedidosFrom, pedidosKey, setOrderStateArgs, type EstadoDePedido, type Pedido, type Pedidos } from '@/api/pedidos';
import type { LoQueUsa } from '@/api/servicios';
import {
  ayerDe, canalTexto, canalesDe, conDias, conEstado, cuandoTexto, delCanal, historiaDe, hoyDePedidos, losDeHoy, partesDePedidos, pedidosConCola, pedidosEnVivo, pideTexto, resumenDePedido, sigueDe, tituloDe, usaPedidos,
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
    expect(p?.renglones[0]).toEqual({ id: 'l1', nombre: 'Chilaquiles', tamano: 'Grande', cantidad: 2, nota: 'Sin cebolla', total: 20400, cancelado: false,
      elecciones: [{ grupo: 'Salsa', nombre: 'Verdes', extra: 0 }, { grupo: 'Extras', nombre: 'Huevo', extra: 1200 }] });
  });

  it('⚠️ a state, a channel or a key it does not know never loses the list', () => {
    const p = pedidosFrom({ ...RESPUESTA, algo: 1, orders: [{ ...FILA, state: 'en_camino', channel: 'dron', eat: 'parado', cancelled_at: 'x' }] })?.pedidos[0];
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
      pedido('3', { tomadoEn: las(13) }), pedido('1', { tomadoEn: las(12), estado: 'listo' }),
      pedido('a', { estado: 'entregado', entregadoEn: las(12, 30) }), pedido('b', { estado: 'entregado', entregadoEn: las(12, 50) }),
    ]);
    expect([pendientes.map((p) => p.id), yaEstan.map((p) => p.id)]).toEqual([['1', '3'], ['b', 'a']]);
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

describe('the words', () => {
  it('of a row', () => {
    const p = pedido('38');
    expect([tituloDe(p), tituloDe({ ...p, nombre: null })]).toEqual(['38 · Ana', '38 · Teléfono']);
    expect(cuandoTexto(p, HOY)).toBe('13:05 · Teléfono · para llevar · para las 14:30');
    expect(cuandoTexto({ ...p, nombre: null, paraLas: null }, '2026-12-28')).toBe('Ayer 13:05 · para llevar');
    expect(cuandoTexto({ ...p, nombre: null, paraLas: null }, '2026-12-30')).toBe('Dom 27 13:05 · para llevar');
    expect(resumenDePedido(p)).toBe('2 Chilaquiles');
    expect(pideTexto(p.renglones[0]!)).toBe('Grande · Verdes · Huevo + $12');
    expect(pideTexto({ ...p.renglones[0]!, tamano: null, elecciones: [] })).toBeNull();
    expect(historiaDe({ ...p, listoEn: las(13, 20), entregadoEn: las(13, 40) })).toEqual(['Lo tomó Mari', 'Listo a las 13:20', 'Entregado a las 13:40']);
  });

  it('of its tile on Hoy', () => {
    const deAyer = pedido('9', { dia: '2026-12-26' });
    expect(pedidosEnVivo(leidos(), las(9))).toEqual({ valor: 'Ninguno por entregar', detalle: 'Todavía no hay pedidos hoy', porHacer: false });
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
