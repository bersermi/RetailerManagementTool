import { describe, expect, it } from 'vitest';

import { pagosNuevosOf, payOrderArgs, type PagoNuevo, type Pedido, type RenglonNuevo } from '@/api/pedidos';
import { entreCuantos, loElegido, parteIgual, porPagar, valorDe } from '@/lib/dividir';
import { conCambio, conDescuento, conEnvioDicho, conPagos, pedidoTomado, quitarDe } from '@/lib/pedidos';
import { repartir } from '@/lib/vender';

// Card 198: a table's bill, split in equal parts or by dish.

const renglon = (id: string, precio: number, cantidad = 1): RenglonNuevo => ({ id, platillo: id, tamanoId: null, nombre: id, tamano: null, precio, cantidad, nota: null, elecciones: [] });
const orden = (id: string, renglones: readonly RenglonNuevo[]): Pedido => pedidoTomado({ id, folio: id, canal: 'mesa', comer: 'aqui', nombre: null, nota: null, paraLas: null, en: '2026-12-27T02:00:00.000Z', renglones });
const pago = (monto: number, mas: Partial<PagoNuevo> = {}): PagoNuevo => ({ id: `p${monto}`, metodo: 'efectivo', monto, propina: 0, recibido: null, ...mas });
let n = 0;
const id = () => `n${(n += 1)}`;

/** One pays, as `/mesas` does it; the orders as the next one finds them. */
function paga(pedidos: readonly Pedido[], elegidos: Record<string, number>, mas: Partial<PagoNuevo> = {}) {
  const de = loElegido(pedidos, elegidos);
  const monto = de.reduce((s, x) => s + x.monto, 0);
  const partes = repartir(pago(monto, { id: id(), ...mas }), [], id, de);
  return { monto, partes, quedan: pedidos.map((p) => conPagos(p, partes.filter((x) => x.pedido === p.id).map((x) => x.pago))) };
}
const deben = (pedidos: readonly Pedido[]) => pedidos.reduce((s, p) => s + (p.debe ?? 0), 0);

describe('198.1 · in equal parts', () => {
  it('whole pesos, and the last pays what is owed', () => {
    let debe = 100_000;
    const pagaron = [];
    for (let entre = 6; 0 < entre; entre -= 1) {
      const suyo = parteIgual(debe, entre);
      pagaron.push(suyo);
      debe -= suyo;
    }
    expect(debe).toBe(0);
    expect(pagaron).toEqual([16_700, 16_700, 16_700, 16_600, 16_700, 16_600]);
  });

  it('⚠️ whatever is owed and however many they are, no part is nothing, more than is owed, or leaves a debt', () => {
    for (const total of [1, 99, 100, 150, 333, 1_999, 10_050, 123_457]) {
      for (let personas = 1; personas <= 12; personas += 1) {
        let debe = total;
        for (let entre = personas; 0 < entre && 0 < debe; entre -= 1) {
          const suyo = parteIgual(debe, entre);
          expect(suyo).toBeGreaterThan(0);
          expect(suyo).toBeLessThanOrEqual(debe);
          debe -= suyo;
        }
        expect(debe).toBe(0);
      }
    }
  });

  it('begins with the people of the table, less those who paid; with two when nobody said', () => {
    expect(entreCuantos(60_000, 60_000, 6)).toBe(6);
    expect(entreCuantos(40_000, 60_000, 6)).toBe(4);
    expect(entreCuantos(100, 60_000, 6)).toBe(1);
    expect(entreCuantos(60_000, 60_000, null)).toBe(2);
    expect(entreCuantos(60_000, 60_000, 1)).toBe(2);
    expect(entreCuantos(0, 0, 4)).toBe(4);
    // Three of six paid less than their half: three are left, not two.
    expect([entreCuantos(27_500, 71_050, 6, 3), entreCuantos(27_500, 71_050, null, 3)]).toEqual([3, 1]);
  });
});

describe('198.2 · by dish', () => {
  const cena = () => [orden('1', [renglon('mole', 12_000, 2), renglon('sopa', 6_550), renglon('agua', 2_500, 6)]), orden('2', [renglon('flan', 4_500, 3), renglon('cafe', 3_000, 4)])];

  it('⚠️ a dinner for six, two rounds, each their own: every payment says its lines, and nothing is left owed', () => {
    let mesa: readonly Pedido[] = cena();
    const total = deben(mesa);
    let suma = 0;
    const cada: Record<string, number>[] = [{ mole: 1, agua: 1, flan: 1 }, { mole: 1, agua: 1, cafe: 1 }, { sopa: 1, agua: 1, cafe: 1 }, { agua: 1, flan: 1 }, { agua: 1, flan: 1, cafe: 1 }, { agua: 1, cafe: 1 }];
    for (const suyo of cada) {
      const { monto, partes, quedan } = paga(mesa, suyo);
      suma += monto;
      expect(partes.every((x) => 0 < (x.pago.lineas ?? []).length)).toBe(true);
      expect(partes.map((x) => x.pedido)).toEqual(['1', '2']);
      expect(deben(quedan)).toBe(deben(mesa) - monto);
      mesa = quedan;
    }
    expect(suma).toBe(total);
    expect(mesa.map((p) => p.debe)).toEqual([0, 0]);
    expect(porPagar(mesa)).toEqual([]);
  });

  it('⚠️ a discount falls on each alike, to the centavo', () => {
    let mesa: readonly Pedido[] = [conDescuento(orden('1', [renglon('a', 3_333, 3), renglon('b', 10_001)]), { id: 'd', monto: 4_997, porque: 'x', quita: false, visto: 0 })];
    const total = deben(mesa);
    let suma = 0;
    const cada: Record<string, number>[] = [{ a: 1 }, { a: 1 }, { b: 1 }, { a: 1 }];
    for (const suyo of cada) {
      const { monto, quedan } = paga(mesa, suyo);
      expect(0 < monto && monto < 10_001).toBe(true);
      suma += monto;
      mesa = quedan;
    }
    expect([suma, deben(mesa)]).toEqual([total, 0]);
  });

  it('⚠️ whoever pays the last dishes pays what is owed, also when someone gave an amount before', () => {
    const [a] = cena();
    const antes = conPagos(a as Pedido, [pago(10_000)]);
    expect(loElegido([antes], { mole: 2, sopa: 1, agua: 6 })).toEqual([{ pedido: '1', monto: (antes.debe ?? 0), lineas: [{ id: 'mole', cantidad: 2 }, { id: 'sopa', cantidad: 1 }, { id: 'agua', cantidad: 6 }] }]);
    // Never more than is owed.
    const casi = conPagos(a as Pedido, [pago(40_000)]);
    expect(loElegido([casi], { mole: 1 })[0]?.monto).toBe(casi.debe);
  });

  it('never offers what is paid, taken off or free, nor more than are left', () => {
    const [a] = cena();
    const p = conPagos(conCambio(orden('1', [renglon('mole', 12_000, 2), renglon('sopa', 6_550), renglon('pan', 0)]), { agrega: [], quita: [{ id: 'sopa', porque: 'x', por: null }] }), [pago(12_000, { lineas: [{ id: 'mole', cantidad: 1 }] })]);
    expect(porPagar([p]).map((x) => [x.renglon.id, x.quedan])).toEqual([['mole', 1]]);
    expect(loElegido([p], { mole: 5, sopa: 1 })).toEqual([{ pedido: '1', monto: 12_000, lineas: [{ id: 'mole', cantidad: 1 }] }]);
    expect(valorDe(a as Pedido, (a as Pedido).renglones[0] as Pedido['renglones'][number], 1)).toBe(12_000);
  });

  it('⚠️ an answer older than 0134 says nothing of what is covered: not offered by dish', () => {
    const [a] = cena();
    expect(porPagar([{ ...(a as Pedido), renglones: (a as Pedido).renglones.map(({ cubiertos: _, ...r }) => r) }])).toEqual([]);
  });

  it('what was paid of a line stays paid of the one in its place', () => {
    const p = conPagos(orden('1', [renglon('mole', 12_000, 3)]), [pago(12_000, { lineas: [{ id: 'mole', cantidad: 1 }] })]);
    const quitado = conCambio(p, quitarDe(p.renglones[0] as Pedido['renglones'][number], 1, 'frío', 'otro'));
    expect(porPagar([quitado]).map((x) => [x.renglon.id, x.quedan])).toEqual([['otro', 1]]);
    expect(quitado.debe).toBe(12_000);
  });

  it('one bill over two orders: the change and the tip with the last, each with its own lines', () => {
    const { monto, partes } = paga(cena(), { mole: 1, cafe: 1 }, { propina: 1_500, recibido: 20_000 });
    expect(monto).toBe(15_000);
    expect(partes.map((x) => [x.pago.monto, x.pago.propina, x.pago.recibido, x.pago.lineas])).toEqual([
      [12_000, 0, 12_000, [{ id: 'mole', cantidad: 1 }]],
      [3_000, 1_500, 8_000, [{ id: 'cafe', cantidad: 1 }]],
    ]);
  });
});

describe('198.3 · what is sent, and what waits on the phone', () => {
  const suyo = pago(12_000, { lineas: [{ id: 'mole', cantidad: 2 }] });
  it('the lines by the names pay_order reads, and none when there are none', () => {
    const args = payOrderArgs('k', 'o', [suyo, pago(100), pago(200, { lineas: [] })], new Date(0));
    expect(args.p_payments.map((p) => p.lines)).toEqual([[{ id: 'mole', quantity: 2 }], undefined, undefined]);
    expect('lines' in (args.p_payments[1] ?? {})).toBe(false);
  });
  it('⚠️ kept and read back; a note that cannot be read never loses the payment', () => {
    expect(pagosNuevosOf(JSON.parse(JSON.stringify([suyo])))).toEqual([suyo]);
    expect(pagosNuevosOf([{ ...pago(100), lineas: 'x' }])).toEqual([pago(100)]);
  });
  it('sent twice, it covers once', () => {
    const p = conPagos(conPagos(orden('1', [renglon('mole', 6_000, 4)]), [suyo]), [suyo]);
    expect([p.debe, p.renglones[0]?.cubiertos]).toEqual([12_000, 2]);
  });
});

describe('212 · what it costs to deliver is no dish of anybody', () => {
  it('⚠️ a dish is worth its price, and whoever pays the last pays the delivery', () => {
    const p = conEnvioDicho(orden('1', [renglon('mole', 6_000), renglon('sopa', 4_000)]), { costo: 3_000, zona: null });
    expect(p.debe).toBe(13_000);
    const uno = paga([p], { mole: 1 });
    expect(uno.monto).toBe(6_000);
    const dos = paga(uno.quedan, { sopa: 1 });
    expect(dos.monto).toBe(7_000);
    expect(deben(dos.quedan)).toBe(0);
  });
});
