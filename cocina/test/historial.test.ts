// Card 154: who did what with the money, read from `0125` (`@/api/historial`) and said in words (`@/lib/historial`). The
// database's half is `supabase/tests/0125_…`, and the two together `docs/checks/154-history-contract.sh`.
import { describe, expect, it } from 'vitest';

import { historialKey, historyArgs, paginaFrom, type Hecho } from '@/api/historial';
import { shouldPersistKey } from '@/api/persist';
import { poderesFrom } from '@/api/poderes';
import type { LoQueUsa } from '@/api/servicios';
import { detallesDe, diasDe, montoTexto, porDia, queTexto, tieneHistorial } from '@/lib/historial';

const AHORA = new Date(2026, 11, 27, 18, 0);
const a = (h: number, min = 0, dia = 27) => new Date(2026, 11, dia, h, min);
const FILA = {
  what: 'cancelado', id: 'o1', at: a(14, 5).toISOString(), location_id: 'l1', amount: '80.00', reason: 'Se equivocó', detail: null, person_id: 'p1', by: 'Beto', how: 'pin',
  account: 'Beto', allowed_by: null, order_id: 'o1', folio: '12', day: '2026-12-27', reservation_id: null, till_id: null,
};
const RESPUESTA = { rows: [FILA], more: false, people: [{ id: 'p1', name: 'Beto', works: true }, { id: 'p2', name: null, works: false }] };
const lee = (parte: object): Hecho => paginaFrom({ ...RESPUESTA, rows: [{ ...FILA, ...parte }] })!.hechos[0]!;
const deCaja = { order_id: null, folio: null, day: null, till_id: 't1' };

describe('what the database answers', () => {
  it('is read whole, a person with no name left out of who may be chosen', () => {
    expect(paginaFrom(RESPUESTA)).toEqual({
      hechos: [{ que: 'cancelado', id: 'o1', en: a(14, 5), monto: 8000, porque: 'Se equivocó', detalle: null, quien: 'Beto', cuenta: 'Beto', sinRevisar: false, permitio: null, pedido: { id: 'o1', folio: '12', dia: '2026-12-27' }, deApartado: false, lugar: 'l1' }],
      sigue: null,
      personas: [{ id: 'p1', nombre: 'Beto' }],
      varias: true,
    });
  });

  it('⚠️ goes on from its last row as it came, one this build does not know included', () => {
    const nueva = { ...FILA, what: 'propina', id: 'x', at: '2026-12-27T20:05:00.123456+00:00' };
    const p = paginaFrom({ ...RESPUESTA, rows: [FILA, nueva], more: true })!;
    expect(p.hechos.map((h) => h.id)).toEqual(['o1']);
    expect(p.sigue).toEqual({ at: '2026-12-27T20:05:00.123456+00:00', id: 'x', what: 'propina' });
    expect(historyArgs('k1', '2026-12-21', '2026-12-27', 'p1', p.sigue, null)).toEqual({ p_workspace_id: 'k1', p_from: '2026-12-21', p_to: '2026-12-27', p_person: 'p1', p_after: p.sigue });
    expect(historyArgs('k1', '2026-12-27', '2026-12-27', null, null, null)).toEqual({ p_workspace_id: 'k1', p_from: '2026-12-27', p_to: '2026-12-27' });
  });

  it('what it cannot read is not half read', () => {
    for (const mal of [null, {}, { ...RESPUESTA, more: undefined }, { ...RESPUESTA, rows: [{ ...FILA, amount: 80 }] }, { ...RESPUESTA, rows: [{ ...FILA, at: 'ayer' }] }]) expect(paginaFrom(mal)).toBeUndefined();
  });

  it('⚠️ is never kept on the phone: it names people', () => {
    expect(shouldPersistKey(historialKey('u1', 'k1', '2026-12-27', '2026-12-27', null, null))).toBe(false);
  });
});

describe('in words', () => {
  it('each thing done', () => {
    const dice = (parte: object) => queTexto(lee(parte));
    expect(dice({})).toBe('Canceló el pedido 12');
    expect(dice({ what: 'quitado', detail: 'Mole' })).toBe('Quitó Mole del pedido 12');
    expect(dice({ what: 'devuelto', detail: 'efectivo' })).toBe('Devolvió dinero del pedido 12');
    expect(dice({ what: 'devuelto', order_id: null, folio: null, day: null, reservation_id: 'r1' })).toBe('Devolvió dinero de un apartado');
    expect(dice({ what: 'descuento' })).toBe('Descontó en el pedido 12');
    expect(dice({ what: 'envio' })).toBe('Bajó el envío del pedido 12');
    expect(dice({ what: 'envio', detail: 'quitado' })).toBe('Quitó el envío del pedido 12');
    expect(dice({ ...deCaja, what: 'entrada', detail: 'Caja' })).toBe('Metió dinero a la caja');
    expect(dice({ ...deCaja, what: 'retiro', detail: 'Barra' })).toBe('Sacó dinero de la caja Barra');
    expect(dice({ ...deCaja, what: 'corte', detail: 'Caja' })).toBe('Contó la caja');
    const deOferta = { order_id: null, folio: null, day: null, amount: null, reason: null };
    expect(dice({ ...deOferta, what: 'publico', detail: 'Mole, Pozole' })).toBe('Publicó una oferta: Mole, Pozole');
    expect(dice({ ...deOferta, what: 'bajo_oferta', detail: 'Mole' })).toBe('Retiró una oferta: Mole');
    // The menu is of no place, and one written as text names no dish.
    expect(dice({ ...deOferta, what: 'menu', detail: 'Mole, Pozole, Flan +4', location_id: null })).toBe('Cambió el menú: Mole, Pozole, Flan +4');
    expect(dice({ ...deOferta, what: 'menu', location_id: null })).toBe('Cambió el menú');
    expect(montoTexto(lee({ ...deOferta, what: 'menu', location_id: null }))).toBeNull();
    expect(dice({ ...deCaja, what: 'caja_junta', detail: 'Caja' })).toBe('Juntó dos cajas en una: la caja');
    expect(dice({ ...deCaja, what: 'caja_separa', detail: 'Barra' })).toBe('Volvió a separar dos cajas: la caja Barra');
    expect(dice({ what: 'fuera_de_puesto', detail: 'pedido', amount: null })).toBe('Tomó el pedido 12, y no le toca');
    expect(dice({ what: 'fuera_de_puesto', detail: 'renglon', amount: null })).toBe('Agregó algo al pedido 12, y no le toca');
    expect(dice({ what: 'fuera_de_puesto', detail: 'pago', amount: null })).toBe('Cobró el pedido 12, y no le toca');
  });

  it('a count says how far off it was; nothing said is no amount', () => {
    expect(montoTexto(lee({}))).toBe('$80');
    expect(montoTexto(lee({ ...deCaja, what: 'corte', amount: '-20.50' }))).toBe('Faltan $20.50');
    expect(montoTexto(lee({ ...deCaja, what: 'corte', amount: '5.00' }))).toBe('Sobran $5');
    expect(montoTexto(lee({ amount: null }))).toBeNull();
  });

  it('⚠️ who let her, whose account it was and a PIN nobody checked are said only when there is something to say', () => {
    expect(detallesDe(lee({}), true)).toEqual(['14:05 · Beto · Se equivocó']);
    expect(detallesDe(lee({ by: null, account: null }), true)).toEqual(['14:05 · Alguien sin nombre · Se equivocó']);
    expect(detallesDe(lee({ by: null, account: null }), false)).toEqual(['14:05 · Se equivocó']);
    // Under her own name: it is not said again, and the day is.
    expect(detallesDe(lee({}), true, new Date(2027, 5, 1))[0]).toMatch(/\d.*14:05 · Se equivocó$/);
    expect(detallesDe(lee({ what: 'descuento', detail: 'retirado', allowed_by: 'Ana', account: 'Tableta', how: 'sin_revisar', reason: null }), true)).toEqual([
      '14:05 · Beto', 'Después se quitó el descuento', 'Con permiso de Ana', 'Con la cuenta de Tableta', 'Su PIN no se ha revisado',
    ]);
  });

  it('by day, the days asked for, and who has a door to it', () => {
    const hechos = [lee({}), lee({ id: 'b', at: a(9).toISOString() }), lee({ id: 'c', at: a(20, 0, 26).toISOString() })];
    expect(porDia(hechos, AHORA).map((d) => [d.titulo, d.hechos.length])).toEqual([['Hoy', 2], ['Ayer', 1]]);
    expect(diasDe('hoy', AHORA)).toEqual({ desde: '2026-12-27', hasta: '2026-12-27' });
    expect(diasDe('ayer', AHORA)).toEqual({ desde: '2026-12-26', hasta: '2026-12-26' });
    expect(diasDe('semana', AHORA)).toEqual({ desde: '2026-12-21', hasta: '2026-12-27' });
    expect(diasDe('mes', AHORA)).toEqual({ desde: '2026-11-28', hasta: '2026-12-27' });
    const usa = (...estos: ('pedidos' | 'caja' | 'numeros')[]): LoQueUsa => ({ elecciones: Object.fromEntries(estos.map((s) => [s, { estado: 'on' as const, desde: a(9) }])), ofrecidos: estos, proximamente: false, pedidosDeMenu: 0 });
    expect(tieneHistorial('owner', usa('caja'), undefined)).toBe(true);
    expect(tieneHistorial('manager', usa('pedidos'), undefined)).toBe(true);
    expect(tieneHistorial('staff', usa('pedidos', 'caja'), undefined)).toBe(false);
    expect(tieneHistorial('owner', usa('numeros'), undefined)).toBe(false);
    expect(tieneHistorial(undefined, usa('caja'), undefined)).toBe(false);
    // ⚠️ A manager of some places alone is staff for the shared rule: `my_powers` says it, and only while the team is offered.
    const dice = (offered: boolean, historial: string) => poderesFrom({ offered, powers: { historial } });
    expect(tieneHistorial('staff', usa('caja'), dice(true, 'si'))).toBe(true);
    expect(tieneHistorial('staff', usa('caja'), dice(true, 'no'))).toBe(false);
    expect(tieneHistorial('staff', usa('caja'), dice(false, 'si'))).toBe(false);
  });
});
