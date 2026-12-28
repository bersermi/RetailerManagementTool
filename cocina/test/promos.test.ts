// Cards E3-12 and E2-12: what comes off an account by itself, and what an app keeps, between the phone and `0127` (`@/api/promos`),
// and what is drawn of them (`@/lib/promos`, `@/lib/comisiones`). The figures are those `supabase/tests/0127_…` proves of the database.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { VACIA, encolar, escribirCola, leerCola, llamadaDe, type DeUnPedido, type EstadoDeCola, type Nuevo } from '@/api/cola';
import { pedidoFrom, takeOrderArgs, type Pedido, type RenglonNuevo } from '@/api/pedidos';
import { appFeesArgs, comisionesFrom, correctAppFeeArgs, promosFrom, savePromoArgs, setAppCommissionArgs, type Promo } from '@/api/promos';
import { shouldPersistKey } from '@/api/persist';
import { comisionDe, porApp } from '@/lib/comisiones';
import { conCambio, conDescuento, pedidoTomado, pedidosConCola, quitarDe } from '@/lib/pedidos';
import { cuandoDePromo, cuenta, lasQueQuedan, nombreDePromo, quitaDe } from '@/lib/promos';
import { ticketDe } from '@/lib/ticket';
import { COMO_VA, cuentasDe, pedidoDe, renglonSuelto } from '@/lib/vender';

const sql = readFileSync(join(__dirname, '../../supabase/migrations/0127_promotions_that_discount.sql'), 'utf8');
/** A Tuesday. */
const las = (h: number, min = 0, dia = 29) => new Date(2026, 11, dia, h, min);
const promo = (parte: Partial<Promo> = {}): Promo => ({ id: 'p', nombre: '2×1', tipo: '2x1', valor: null, platillos: null, dias: null, horas: null, hasta: null, terminada: false, ...parte });
const de = (id: string, precio: number, cantidad = 1, platillo: string | null = id): RenglonNuevo => ({ ...renglonSuelto(id, id, precio, cantidad), platillo });
const c = (precio: number, cantidad: number, extras = 0) => ({ precio, cantidad, total: (precio + extras) * cantidad });

describe('what it takes off', () => {
  it('⚠️ 2×1 and 3×2: the dearest is paid, in the order of price over all the lines, and what was added to it too', () => {
    const dos = { tipo: '2x1', valor: null } as const;
    expect(quitaDe(dos, [c(4000, 1)])).toBe(0);
    expect(quitaDe(dos, [c(4000, 1), c(9000, 1)])).toBe(4000);
    expect(quitaDe(dos, [c(4000, 3), c(9000, 2)])).toBe(13000);
    expect(quitaDe(dos, [c(4000, 2, 1500)])).toBe(4000);
    const tres = { tipo: '3x2', valor: null } as const;
    expect([2, 3, 5, 6].map((n) => quitaDe(tres, [c(1000, n)]))).toEqual([0, 1000, 1000, 2000]);
  });
  it('so much per cent in whole pesos, and so many pesos once, never more than there is', () => {
    expect(quitaDe({ tipo: 'porciento', valor: 15 }, [c(9900, 1)])).toBe(1500);
    expect(quitaDe({ tipo: 'porciento', valor: 100 }, [c(9950, 1)])).toBe(9950);
    expect([quitaDe({ tipo: 'pesos', valor: 2000 }, [c(9900, 3)]), quitaDe({ tipo: 'pesos', valor: 2000 }, [c(1500, 1)])]).toEqual([2000, 1500]);
  });
  it('counts by its dishes, its days, its hours, up to the last minute, and its last day', () => {
    const p = promo({ platillos: ['a'], dias: [2], horas: { desde: 13 * 60, hasta: 17 * 60 }, hasta: '2026-12-29' });
    expect([cuenta(p, 'a', las(13)), cuenta(p, 'a', las(16, 59)), cuenta(p, 'a', las(17)), cuenta(p, 'a', las(12, 59)), cuenta(p, 'b', las(14)), cuenta(p, null, las(14)), cuenta(p, 'a', las(14, 0, 30))]).toEqual([true, true, false, false, false, false, false]);
    expect([cuenta(promo({ hasta: '2026-12-28' }), null, las(9)), cuenta(promo(), null, las(9))]).toEqual([false, true]);
  });
});

describe('on the account', () => {
  const diez = promo({ id: 'q', nombre: '10% menos', tipo: 'porciento', valor: 10 });
  const carro = [de('a', 8000, 2)];
  it('⚠️ one alone, the one that takes the most off; hers chosen, or none; and a discount by hand over what is left', () => {
    const con = (como: object = {}) => cuentasDe(carro, { ...COMO_VA, ...como }, [diez, promo()], las(9));
    expect([con().promo?.promo.id, con().total, con().promos.length]).toEqual(['p', 8000, 2]);
    expect([con({ promo: 'q' }).total, con({ promo: null }).total, con({ promo: 'ya no está' }).total]).toEqual([14400, 16000, 8000]);
    expect(con({ descuento: { cuanto: { porciento: 50 }, porque: 'x' } })).toMatchObject({ descuento: 4000, total: 4000 });
    expect(con({ tipo: 'app' })).toMatchObject({ promo: null, promos: [], total: 16000 });
  });
  it('one that takes nothing off is not offered, nor one ended', () => {
    expect(lasQueQuedan([promo(), promo({ id: 'r', tipo: 'pesos', valor: 500, terminada: true })], [{ ...c(8000, 1), platillo: 'a' }], las(9))).toEqual([]);
  });
});

describe('on an order', () => {
  const nuevo = pedidoDe([de('a', 8000, 2), de('b', 3000)], COMO_VA, { id: 'o', folio: 'B1', en: las(13), promo: promo({ platillos: ['a'] }) });
  it('goes with it by its id, waits on the phone whole, and is drawn as the database will answer', () => {
    expect(takeOrderArgs('k', nuevo).p_order).toMatchObject({ promo_id: 'p' });
    expect(takeOrderArgs('k', pedidoDe([de('a', 1)], COMO_VA, { id: 'o', folio: null, en: las(13) })).p_order).not.toHaveProperty('promo_id');
    expect(JSON.stringify(takeOrderArgs('k', nuevo))).not.toContain('enPromo');
    expect(pedidoTomado(nuevo)).toMatchObject({ total: 11000, debe: 11000, promo: { id: 'p', nombre: '2×1', quita: 8000 } });
    const store = new Map<string, string>();
    const disco = { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => void store.set(k, v), removeItem: (k: string) => void store.delete(k) };
    const toma: Nuevo = { usuario: 'u', cocina: 'k', tipo: 'toma', reserva: 'o', en: las(13), nuevo };
    const quita: Nuevo = { usuario: 'u', cocina: 'k', tipo: 'descuenta', reserva: 'o:descuenta:p:quita', en: las(14), pedido: 'o', descuento: { promo: true, id: 'p', monto: 8000, porque: '2×1', quita: true } };
    const cola: EstadoDeCola = [toma, quita].reduce(encolar, VACIA);
    escribirCola(disco, cola, las(14));
    expect(leerCola(disco).envios).toEqual(cola.envios);
    expect(llamadaDe(cola.envios[1]!)).toEqual({ tipo: 'sinPromo', args: { p_workspace_id: 'k', p_order_id: 'o', p_promo_id: null } });
    expect(pedidosConCola({ seOfrecen: true, hoy: '2026-12-29', pedidos: [] }, cola.envios as readonly DeUnPedido[]).pedidos[0]).toMatchObject({ promo: null, total: 19000, debe: 19000 });
  });
  it('⚠️ what is left of a line keeps counting; a line gone, or a discount by hand, counts over it', () => {
    const p = pedidoTomado(nuevo);
    const linea = p.renglones[0]!;
    expect(conCambio(p, quitarDe(linea, 1, 'x', 'n'))).toMatchObject({ total: 11000, promo: { quita: 0 } });
    expect(conCambio(p, { agrega: [de('c', 1000)], quita: [] })).toMatchObject({ total: 12000 });
    expect(conDescuento(p, { id: 'd', monto: 1000, porque: 'x', quita: false })).toMatchObject({ total: 10000, debe: 10000 });
  });
  const FILA = { id: 'o', location_id: 'x', day: '2026-12-29', folio: '7', channel: 'mostrador', eat: 'llevar', label: null, note: null, state: 'tomado', due_at: null, taken_at: las(13).toISOString(), ready_at: null, delivered_at: null, taken_by: null, total: '80.00', due: '0.00',
    payments: [{ id: 'y', kind: 'cobro', refund_of: null, method: 'efectivo', amount: '80.00', tip: '0.00', tendered: null }], promo: { id: 'p', name: '2×1 en Tacos', kind: '2x1', value: null, off: '80.00' },
    lines: [{ id: 'l', dish_id: 'a', size_id: null, name: 'Tacos', size: null, price: '80.00', quantity: 2, note: null, total: '160.00', choices: [], in_promo: true }] };
  it('is read, with a kind newer than this build kept as the database said it', () => {
    const p = pedidoFrom(FILA) as Pedido;
    expect([p.promo, p.renglones[0]?.enPromo]).toEqual([{ id: 'p', nombre: '2×1 en Tacos', quita: 8000, regla: { tipo: '2x1', valor: null } }, true]);
    const otro = pedidoFrom({ ...FILA, promo: { ...FILA.promo, kind: '4x3' } }) as Pedido;
    expect(conCambio(otro, { agrega: [de('c', 1000)], quita: [] })).toMatchObject({ total: 9000, promo: { quita: 8000 } });
    expect(pedidoFrom({ ...FILA, promo: { ...FILA.promo, kind: 'porciento', value: '15.00' } })?.promo?.regla).toEqual({ tipo: 'porciento', valor: 15 });
  });
  it('⚠️ the ticket says which it was and how much', () => {
    const dice = ticketDe('Fonda', pedidoFrom(FILA) as Pedido);
    expect(dice).toContainEqual({ k: 'chica', texto: '2×1 en Tacos', monto: '−$80' });
    expect(dice).toContainEqual({ k: 'chica', texto: 'Subtotal', monto: '$160' });
    expect(dice.some((r) => 'texto' in r && r.texto === 'Descuento')).toBe(false);
  });
});

describe('hers', () => {
  const FILA = { id: 'p', name: 'Jueves', kind: 'pesos', value: '20.50', dish_ids: ['a'], days: [4], from_minute: 780, to_minute: 1020, ends_on: '2027-01-31', ended: false };
  it('are read, one of a kind it does not know left out, and written by the names of the database', () => {
    const suyas = promosFrom({ offered: true, today: '2026-12-29', promos: [FILA, { ...FILA, id: 'z', kind: '4x3' }] })?.promos;
    expect(suyas).toEqual([{ id: 'p', nombre: 'Jueves', tipo: 'pesos', valor: 2050, platillos: ['a'], dias: [4], horas: { desde: 780, hasta: 1020 }, hasta: '2027-01-31', terminada: false }]);
    const { terminada: _, ...una } = suyas![0]!;
    const { ended: _e, ...fila } = FILA;
    expect(savePromoArgs('k', una)).toEqual({ p_workspace_id: 'k', p_promo: fila });
    for (const clave of Object.keys(fila)) expect(sql).toContain(`'${clave}'`);
    expect(promosFrom({ offered: true, promos: [{ ...FILA, name: 3 }] })).toBeUndefined();
    expect([shouldPersistKey(['cocina', 'promos', 'u', 'k']), shouldPersistKey(['cocina', 'comisiones', 'u', 'k'])]).toEqual([true, false]);
  });
  it('say what they are', () => {
    const dos = { tipo: '2x1', valor: null } as const;
    expect([nombreDePromo(dos, null), nombreDePromo(dos, ['Tacos']), nombreDePromo({ tipo: 'porciento', valor: 15 }, ['a', 'b']), nombreDePromo({ tipo: 'pesos', valor: 2000 }, null)]).toEqual(['2×1', '2×1 en Tacos', '15% menos en 2 platillos', '$20 menos']);
    expect(nombreDePromo(dos, ['Chilaquiles verdes con huevo y crema de rancho']).length).toBeLessThanOrEqual(40);
    expect([cuandoDePromo(promo()), cuandoDePromo(promo({ dias: [4], horas: { desde: 780, hasta: 1020 }, hasta: '2027-01-31' }))]).toEqual(['Siempre', 'Los jueves, de 13:00 a 17:00 · hasta el 31 de enero']);
  });
});

describe('what an app keeps', () => {
  const o = (id: string, app: string, total: string, fee: string | null, corrected = false) => ({ id, app, folio: id, label: null, day: '2026-12-29', total, fee, corrected });
  const leidas = comisionesFrom({ percents: { rappi: '30.0' }, orders: [o('1', 'didi', '50.00', null), o('2', 'rappi', '100.00', '30.00'), o('3', 'rappi', '100.00', '25.50', true)] })!;
  it('⚠️ is an estimate until she says it, and one not known is never nothing', () => {
    expect(porApp(leidas).map((a) => [a.app, a.porciento, comisionDe(a)])).toEqual([['rappi', 30, 'aprox. $55.50'], ['didi', null, 'Sin calcular']]);
    expect(comisionDe({ pedidos: leidas.pedidos.filter((p) => p.corregida) })).toBe('$25.50');
    expect(comisionesFrom({ percents: {}, orders: [{ id: '1' }] })).toBeUndefined();
  });
  it('is written by the names of the database', () => {
    expect([appFeesArgs('k', 'a', 'b', null), setAppCommissionArgs('k', 'rappi', 27.5), correctAppFeeArgs('k', 'o', 2550), correctAppFeeArgs('k', 'o', null).p_fee]).toEqual([
      { p_workspace_id: 'k', p_from: 'a', p_to: 'b' }, { p_workspace_id: 'k', p_app: 'rappi', p_percent: 27.5 }, { p_workspace_id: 'k', p_order_id: 'o', p_fee: '25.50' }, null,
    ]);
  });
});
