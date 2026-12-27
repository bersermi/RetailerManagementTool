import { describe, expect, it } from 'vitest';

import { VACIA, crearDrenaje, encolar, mesasRetenidas, reservaDePaso, type Envio, type EstadoDeCola, type Llamada } from '@/api/cola';
import { conPaso, type PasoDeMesa, type Sentada } from '@/lib/sala';

// Card 197: a table is freed after what still waits about its orders, and nothing overtakes it.

const T0 = new Date('2026-12-27T19:00:00Z');
const min = (n: number) => new Date(T0.getTime() + n * 60_000);
const base = { usuario: 'u', cocina: 'k' };
const libera = (sentada: string, pedidos: readonly string[]): PasoDeMesa => ({ que: 'liberar', id: `lib-${sentada}`, sentada, pedidos });
const abre = (sentada: string, mesa: string): PasoDeMesa => ({ que: 'abrir', sentada, lugarId: 'l', mesas: [mesa], personas: 2 });
const paso = (e: EstadoDeCola, p: PasoDeMesa, m = 5) => encolar(e, { tipo: 'mesa', ...base, reserva: reservaDePaso(p), en: min(m), paso: p });
const cobra = (e: EstadoDeCola, pedido: string, m = 1) =>
  encolar(e, { tipo: 'cobro', ...base, reserva: `${pedido}:p1`, en: min(m), pedido, pagos: [{ id: 'p1', forma: 'efectivo', monto: 8500 }] as never });

const dice = (l: Llamada) => `${l.tipo}:${'p_change' in l.args && l.tipo === 'cambiaMesa' ? `${l.args.p_change.kind} ${l.args.p_sitting_id}` : 'p_sitting' in l.args ? l.args.p_sitting.id : 'p_order_id' in l.args ? l.args.p_order_id : ''}`;
function sala(estado: EstadoDeCola, falla: (l: Llamada) => unknown) {
  const caja = { estado, mandadas: [] as string[], falla };
  const drenaje = crearDrenaje({
    leer: () => caja.estado, escribir: (e) => void (caja.estado = e), usuario: () => 'u', llego: () => undefined, ahora: () => T0,
    enviar: async (l) => {
      caja.mandadas.push(dice(l));
      const error = caja.falla(l);
      if (error !== null) throw error;
      return { hecho: true, porque: null };
    },
  });
  return { caja, drenaje };
}
const CAIDO = { message: 'upstream', status: 503 };

describe('card 197: a table is freed after its orders', () => {
  it('⚠️ a charge the server answers 503 holds its table, not another one; once charged it goes', async () => {
    const { caja, drenaje } = sala(paso(paso(paso(cobra(VACIA, 'o1'), libera('a', ['o1'])), abre('b', 'm2'), 6), libera('c', ['o9']), 7), (l) => (l.tipo === 'cobro' ? CAIDO : null));
    await drenaje.drenar();
    expect(caja.mandadas).toEqual(['cobro:o1', 'abreMesa:b', 'cambiaMesa:liberar c']);
    expect(caja.estado.envios.map((e) => e.tipo)).toEqual(['cobro', 'mesa']);
    caja.falla = () => null;
    caja.mandadas.length = 0;
    expect((await drenaje.drenar()).stop).toBe('drained');
    expect(caja.mandadas).toEqual(['cobro:o1', 'cambiaMesa:liberar a']);
  });

  it('⚠️ one that waits for a PIN holds it too, and the signal\'s ladder does not climb for either', async () => {
    const conPin: Envio = { ...cobra(VACIA, 'o1').envios[0], pidePin: true };
    const { caja, drenaje } = sala(paso({ envios: [conPin], rechazos: [] }, libera('a', ['o1'])), () => ({ code: 'TD039', message: 'pin' }));
    // The one in the queue is a charge, so it is asked once and waits.
    await drenaje.drenar();
    expect(caja.mandadas.filter((m) => m.startsWith('cambiaMesa'))).toEqual([]);
    expect(caja.estado.envios).toHaveLength(2);
    expect((await drenaje.drenar()).stop).not.toBe('busy');
  });

  it('nothing more of that sitting overtakes it, nor who is moved to a table; who sits down goes', () => {
    let e = paso(cobra(VACIA, 'o1'), libera('a', ['o1']));
    const luego: PasoDeMesa[] = [
      { que: 'reabrir', id: 'r', sentada: 'a' },
      { que: 'juntar', id: 'j', sentada: 'c', con: 'a' },
      { que: 'mover', id: 'm', sentada: 'd', mesas: ['m1'] },
      { que: 'personas', id: 'p', sentada: 'd', personas: 3 },
      { que: 'personas', id: 'q', sentada: 'f', personas: 3 },
      abre('b', 'm1'),
    ];
    for (const p of luego) e = paso(e, p, 6);
    const quietas = mesasRetenidas(e.envios, 'u');
    expect(e.envios.filter((x) => quietas.has(x)).map((x) => (x.tipo === 'mesa' ? `${x.paso.que} ${x.paso.sentada}` : x.tipo))).toEqual(['liberar a', 'reabrir a', 'juntar c', 'mover d', 'personas d']);
    // Somebody else's, on the same phone, holds nothing of hers.
    expect(mesasRetenidas(e.envios, 'otra').size).toBe(0);
  });

  it('a charge made after the freeing does not hold it', () => {
    const e = cobra(paso(VACIA, libera('a', ['o1'])), 'o1', 9);
    expect(mesasRetenidas(e.envios, 'u').size).toBe(0);
  });

  it('⚠️ who sat down there after it was freed stays, on their own', () => {
    const s = (id: string, desde: Date, con: string | null): Sentada => ({ id, lugarId: 'l', mesas: ['m1'], personas: 2, desde, con, juntadaSola: con !== null, pedidos: 0, total: 0, debe: 0, porDevolver: 0, pidioEn: null, esperan: 0 });
    const quedan = conPaso([s('a', min(0), null), s('b', min(2), 'a'), s('c', min(8), 'a')], libera('a', []), min(5));
    expect(quedan).toEqual([{ ...s('c', min(8), null), juntadaSola: false }]);
  });
});
