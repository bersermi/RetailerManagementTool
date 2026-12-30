// Cards 140, 141 and 143: what is sold, how it goes and what is charged (`@/lib/vender`), its sends (`@/api/cola`) and what
// waits drawn over her orders (`@/lib/pedidos`). The database's half: `docs/checks/137-orders-contract.sh`.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { VACIA, desenlaceDe, encolar, escribirCola, leerCola, llamadaDe, type EstadoDeCola, type DeUnPedido, type Nuevo } from '@/api/cola';
import { APPS_DE_REPARTO, METODOS, PLATAFORMA, pagosNuevosOf, pedidoFrom, totalDeRenglon, type PagoNuevo, type Pedido, type Pedidos } from '@/api/pedidos';
import type { Grupo, Platillo, Platillos } from '@/api/platillos';
import { losPorCobrar, metodosDe, pagoTexto, pedidosConCola } from '@/lib/pedidos';
import type { DeviceStore } from '@/lib/store';
import {
  CABEN, COMO_VA, DIAS_ADELANTE, aCuantosDias, aLas, cuantosDice, diasParaElegir, elDiaALas, agregar, billetesPara, cambiar, cobradoTexto, cobroDe, noSeCobra, otraCantidadDe, conOpcion, cuantosDe, cuantosVan, descuentoDe, eleccionDe, eleccionNueva, faltaElegir, gruposDe, losQueVende, pedidoDe, cuentasDe, porqueNoSeVende, propinaDe, seEntregaAlCobrar,
  renglonDe, renglonSuelto, seVendeDeUnToque, sumar, totalDe,
} from '@/lib/vender';

const sql = (n: string) => readFileSync(join(__dirname, '../../supabase/migrations', n), 'utf8');
const HOY = '2026-12-27';
/** A Sunday. */
const las = (h: number, min = 0, dia = 27) => new Date(2026, 11, dia, h, min);
const opcion = (id: string, extra = 0, noHay: string | null = null) => ({ id, nombre: id, extra, noHay });
const grupo = (id: string, minimo: number, maximo: number | null, opciones: Grupo['opciones']): Grupo => ({ id, nombre: id, minimo, maximo, orden: 0, version: 1, opciones });
const platillo = (id: string, parte: Partial<Platillo> = {}): Platillo => ({
  id, categoria: null, nombre: id, descripcion: null, foto: null, precio: 7500, dias: null, desde: null, hasta: null, activo: true, orden: 0, version: 1, noHay: null, tamanos: [], grupos: [], ...parte,
});
const menu = (platillos: Platillo[], grupos: Grupo[] = []): Platillos => ({ seOfrecen: true, hoy: HOY, categorias: [], grupos, platillos });

const guisado = grupo('Guisado', 1, 1, [opcion('Mole'), opcion('Tinga', 0, HOY)]);
const extras = grupo('Extras', 0, 2, [opcion('Huevo', 1200), opcion('Queso', 1000), opcion('Crema', 500)]);
const comida = platillo('Comida', { precio: null, tamanos: [{ id: 'ch', nombre: 'Chica', precio: 6000, noHay: HOY }, { id: 'gr', nombre: 'Grande', precio: 9000, noHay: null }], grupos: ['Extras', 'Guisado'] });
const agua = platillo('Agua', { precio: 2050 });
const M = menu([comida, agua], [guisado, extras]);

describe('what can be sold now', () => {
  it('not what there is none of, nor out of its days or its hours', () => {
    const a = (p: Platillo, at: Date) => porqueNoSeVende(menu([p]), p, at);
    const desayuno = platillo('Huevos', { dias: [1, 7], desde: 480, hasta: 720 });
    expect([a(platillo('x', { noHay: HOY }), las(12)), a(desayuno, las(7, 59)), a(desayuno, las(8)), a(desayuno, las(12)), a(desayuno, las(9, 0, 29))]).toEqual(['hoy', 'hora', null, 'hora', 'hora']);
  });

  it('⚠️ is the database’s own rule: her days with Monday first, from a minute up to another', () => {
    const regla = /create function servicio\.dish_sellable\([\s\S]*?\$\$;/.exec(sql('0113_a_kitchens_dishes.sql'))?.[0] ?? '';
    expect(regla).toContain('extract(isodow from t.here)');
    expect(regla).toContain('t.here >= t.here::date + make_interval(mins => i.from_minute)');
    expect(regla).toContain('t.here < t.here::date + make_interval(mins => i.to_minute)');
  });

  it('is found by its part or by what she types, accents aside; one she took off sale never is', () => {
    const m = menu([platillo('Café de olla', { categoria: 'c' }), platillo('Té'), platillo('Viejo', { activo: false })]);
    const nombres = (parte: string | null, busca = '') => losQueVende(m, parte, busca).map((p) => p.nombre);
    expect([nombres(null), nombres('c'), nombres(''), nombres('c', ' TE'), nombres(null, 'cafe')]).toEqual([['Café de olla', 'Té'], ['Café de olla'], ['Té'], ['Té'], ['Café de olla']]);
  });
});

describe('a dish as it is asked for', () => {
  it('one tap when it asks nothing; else its size stands chosen, and what they must choose is asked', () => {
    expect([seVendeDeUnToque(M, agua), seVendeDeUnToque(M, comida)]).toEqual([true, false]);
    const e = eleccionNueva(comida, HOY);
    expect(e.tamano).toBe('gr');
    expect(faltaElegir(gruposDe(M, comida), e)?.id).toBe('Guisado');
    expect(faltaElegir(gruposDe(M, comida), conOpcion(e, guisado, 'Mole'))).toBeNull();
  });

  it('one of a list takes the place of the other; of several, no more than fit; tapped again, it goes', () => {
    const e = eleccionNueva(comida, HOY);
    const una = conOpcion(conOpcion(e, guisado, 'Mole'), guisado, 'Tinga');
    expect(una.opciones.Guisado).toEqual(['Tinga']);
    const tres = ['Huevo', 'Queso', 'Crema'].reduce((x, o) => conOpcion(x, extras, o), e);
    expect(tres.opciones.Extras).toEqual(['Huevo', 'Queso']);
    expect(conOpcion(tres, extras, 'Huevo').opciones.Extras).toEqual(['Queso']);
  });

  it('makes a line with the names and the prices she saw, and opens again as it was', () => {
    const e = { ...conOpcion(conOpcion(eleccionNueva(comida, HOY), guisado, 'Mole'), extras, 'Huevo'), cantidad: 2, nota: ' Sin sal ' };
    const r = renglonDe(M, comida, e, 'l1');
    expect(r).toMatchObject({ platillo: 'Comida', tamanoId: 'gr', tamano: 'Grande', precio: 9000, cantidad: 2, nota: 'Sin sal' });
    expect(r.elecciones.map((x) => [x.grupo, x.opcion, x.extra])).toEqual([['Extras', 'Huevo', 1200], ['Guisado', 'Mole', 0]]);
    expect(totalDeRenglon(r)).toBe(20400);
    expect(renglonDe(M, comida, eleccionDe(M, comida, r), 'l1')).toEqual(r);
  });
});

const lineaDe = (p: Platillo, id: string, cantidad = 1) => renglonDe(M, p, { ...eleccionNueva(p, HOY), cantidad }, id);

describe('the account', () => {
  it('the same thing again is one line; another note or another size is another', () => {
    const c = agregar(agregar([], lineaDe(agua, 'a')), lineaDe(agua, 'b'));
    expect(c.map((r) => [r.id, r.cantidad])).toEqual([['a', 2]]);
    const conNota = agregar(c, { ...lineaDe(agua, 'c'), nota: 'Sin hielo' });
    expect([conNota.length, cuantosVan(conNota), cuantosDe(conNota, 'Agua'), totalDe(conNota)]).toEqual([2, 3, 3, 6150]);
    expect(sumar(conNota, 'c', -1)).toEqual(c);
    expect(cambiar(c, { ...lineaDe(agua, 'a'), cantidad: 5 })[0]?.cantidad).toBe(5);
  });

  it('something out of her menu is its name and its price', () => {
    expect(renglonSuelto('s', ' Pan ', 1500, 2)).toMatchObject({ platillo: null, nombre: 'Pan', precio: 1500, cantidad: 2, elecciones: [] });
  });

  it('⚠️ how it goes is said in words the database takes, and an hour goes only with a call', () => {
    const base = sql('0114_a_kitchens_orders.sql');
    const con = { id: 'p1', folio: null, en: las(13) };
    const de = (tipo: 'llevar' | 'aqui' | 'telefono' | 'app') => pedidoDe([lineaDe(agua, 'a')], { tipo, app: 'rappi', nombre: ' Ana ', paraLas: las(14), descuento: null }, con);
    expect((['llevar', 'aqui', 'telefono'] as const).map((t) => [de(t).canal, de(t).comer, de(t).paraLas])).toEqual([
      ['mostrador', 'llevar', null], ['mostrador', 'aqui', null], ['telefono', 'llevar', las(14).toISOString()],
    ]);
    const app = de('app');
    expect([app.canal, app.comer, app.paraLas]).toEqual(['rappi', 'domicilio', null]);
    for (const palabra of [...APPS_DE_REPARTO, 'domicilio']) expect(base).toContain(`'${palabra}'`);
    expect(sql('0117_what_an_order_was_paid.sql')).toContain(`'${PLATAFORMA}'`);
    expect(de('aqui').nombre).toBe('Ana');
    expect(pedidoDe([lineaDe(agua, 'a')], COMO_VA, con).nombre).toBeNull();
    for (const palabra of ['mostrador', 'telefono', 'aqui', 'llevar']) expect(base).toContain(`'${palabra}'`);
  });

  it('an hour already past is tomorrow’s', () => {
    expect([aLas(14, 30, las(13)), aLas(14, 30, las(14, 30)), aLas(9, 0, las(13))]).toEqual([las(14, 30), las(14, 30), las(9, 0, 28)]);
  });
});

describe('an order for another day, and many of one thing', () => {
  it('is for the day she turned to, across the month and the year; today past its hour is still tomorrow', () => {
    const ahora = las(13, 0, 30);
    expect(elDiaALas(7, 9, 0, ahora)).toEqual(new Date(2027, 0, 6, 9, 0));
    expect(elDiaALas(0, 9, 0, ahora)).toEqual(las(9, 0, 31));
    expect(elDiaALas(1, 9, 0, ahora)).toEqual(las(9, 0, 31));
    expect([aCuantosDias(las(23, 59, 30), ahora), aCuantosDias(las(0, 0, 31), ahora), aCuantosDias(new Date(2027, 0, 6, 1), ahora)]).toEqual([0, 1, 7]);
  });

  it('names each day whole, and each reads back as the same day', () => {
    const ahora = las(13, 0, 30);
    const dias = diasParaElegir(ahora);
    expect([dias.length, dias[0], dias[1], dias[7]]).toEqual([DIAS_ADELANTE + 1, 'Hoy', 'Mañana', 'Mié 6 de enero']);
    expect(dias.every((_, n) => n === 0 || aCuantosDias(elDiaALas(n, 9, 0, ahora), ahora) === n)).toBe(true);
  });

  it('⚠️ how many is typed: nothing written or a zero changes nothing, and never past what the database takes', () => {
    expect(['200', '', '0', '12a', '99999'].map(cuantosDice)).toEqual([200, null, null, null, CABEN]);
    expect(sql('0114_a_kitchens_orders.sql')).toContain(`check (quantity between 1 and ${CABEN})`);
  });
});

describe('charging', () => {
  const con = (parte: Partial<Parameters<typeof cobroDe>[1]>) => cobroDe(20400, { metodo: 'efectivo', recibido: null, propina: 0, parte: null, ...parte });

  it('exact cash asks nothing; a bill says its change; one that does not cover it says so', () => {
    expect(con({})).toEqual({ monto: 20400, propina: 0, total: 20400, cambio: 0, falta: 0 });
    expect([con({ recibido: 50000 }).cambio, con({ recibido: 20400 }).cambio, con({ recibido: 20000 }).cambio]).toEqual([29600, 0, null]);
    expect(con({ metodo: 'tarjeta', recibido: 100 }).cambio).toBe(0);
  });

  it('⚠️ what an app charged waits on the phone as the app’s, and only an app’s order is paid so', () => {
    const pago = { id: 'p', metodo: PLATAFORMA, monto: 20400, propina: 0, recibido: null } as const;
    expect(pagosNuevosOf([pago])).toEqual([pago]);
    expect([metodosDe({ canal: 'didi' }), metodosDe({ canal: 'telefono' })]).toEqual([['plataforma', ...METODOS], METODOS]);
  });

  it('⚠️ what she was handed stays when a tip or a part moves the total', () => {
    const de = (parte: Partial<Parameters<typeof cobroDe>[1]>) => cobroDe(8500, { metodo: 'efectivo', recibido: 50000, propina: 0, parte: null, ...parte });
    expect([de({}).cambio, de({ propina: 10 }).total, de({ propina: 10 }).cambio, de({ parte: 4000 }).cambio]).toEqual([41500, 9400, 40600, 46000]);
    // A bill that no longer covers it says what is missing; one no longer offered is written in the box.
    expect(de({ recibido: 9000, propina: 10 })).toMatchObject({ cambio: null, falta: 400 });
    expect([otraCantidadDe(null, 20000, 8500), otraCantidadDe(null, 20000, 9400), otraCantidadDe(null, 9000, 9400), otraCantidadDe(null, null, 9400)]).toEqual([null, null, '90', null]);
    expect([otraCantidadDe('500', 50000, 9400), otraCantidadDe('', null, 9400)]).toEqual(['500', '']);
    expect([cobradoTexto({ monto: 4000, propina: 2000 }, 4000), cobradoTexto({ monto: 4000, propina: 0 }, 0)].map((x) => /Cambio/.test(x))).toEqual([true, false]);
  });

  it('a tip is whole pesos over what is paid now, or what she writes', () => {
    expect([propinaDe(20400, 10), propinaDe(20400, 15), propinaDe(2050, 0)]).toEqual([2000, 3100, 0]);
    expect(con({ propina: 10, parte: 10000 })).toMatchObject({ monto: 10000, propina: 1000, total: 11000 });
    expect(con({ propina: { centavos: 550 }, recibido: 21000 })).toMatchObject({ total: 20950, cambio: 50 });
  });

  it('the bills are the ones that cover it, never the exact amount again', () => {
    expect([billetesPara(7500), billetesPara(20400), billetesPara(50000), billetesPara(134000), billetesPara(1550)]).toEqual([
      [8000, 10000, 20000], [22000, 25000, 30000], [60000, 100000], [135000, 140000, 150000], [2000, 5000, 10000],
    ]);
  });
});

const at = (min: number) => las(13, min);
const memoria = (): DeviceStore => {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v), removeItem: (k) => void m.delete(k) };
};
const base = { usuario: 'u1', cocina: 'k1' } as const;
const nuevo = pedidoDe([lineaDe(agua, 'a', 2)], { ...COMO_VA, nombre: 'Ana' }, { id: 'p1', folio: 'B1', en: at(0) });
const pago: PagoNuevo = { id: 'y1', metodo: 'efectivo', monto: 4100, propina: 400, recibido: 5000 };
const toma: Nuevo = { ...base, tipo: 'toma', reserva: 'p1', en: at(0), nuevo };
const cobro = (p: PagoNuevo = pago): Nuevo => ({ ...base, tipo: 'cobro', reserva: p.id, en: at(1), pedido: 'p1', pagos: [p] });
const cancela: Nuevo = { ...base, tipo: 'cancela', reserva: 'p1:cancela', en: at(2), pedido: 'p1', porque: 'Se fue' };
const cola = (...n: Nuevo[]): EstadoDeCola => n.reduce(encolar, VACIA);

describe('a sale kept on the phone', () => {
  it('is written whole, read back the same, and sent by the names of the database', () => {
    const c = cola(toma, cobro(), cancela, toma, cobro());
    expect(c.envios.map((e) => e.tipo)).toEqual(['toma', 'cobro', 'cancela']);
    const store = memoria();
    escribirCola(store, c, at(3));
    expect(leerCola(store).envios).toEqual(c.envios);
    const [t, p, x] = c.envios.map((e) => llamadaDe(e));
    expect(t).toMatchObject({ tipo: 'toma', args: { p_workspace_id: 'k1', p_order: { id: 'p1', folio: 'B1', channel: 'mostrador', eat: 'llevar', label: 'Ana', even_if_out: true, lines: [{ dish_id: 'Agua', price: '20.50', quantity: 2 }] } } });
    expect(p).toEqual({ tipo: 'cobro', args: { p_workspace_id: 'k1', p_order_id: 'p1', p_at: at(1).toISOString(), p_payments: [{ id: 'y1', method: 'efectivo', amount: '41.00', tip: '4.00', tendered: '50.00' }] } });
    expect(x).toEqual({ tipo: 'cancela', args: { p_workspace_id: 'k1', p_order_id: 'p1', p_reason: 'Se fue', p_at: at(2).toISOString() } });
    expect(sql('0117_what_an_order_was_paid.sql')).toContain('pay_order(p_workspace_id uuid, p_order_id uuid, p_payments jsonb, p_at timestamptz default null)');
    for (const m of METODOS) expect(sql('0117_what_an_order_was_paid.sql')).toContain(`'${m}'`);
    expect(sql('0116_an_order_is_changed_and_cancelled.sql')).toMatch(/cancel_order\(p_workspace_id uuid, p_order_id uuid, p_reason text, p_at timestamptz default null\)/);
  });

  it('⚠️ is never lost to a refusal: it waits, unless the kitchen is not hers any more', () => {
    for (const code of ['TD024', 'TD039', 'P0001']) for (const tipo of ['toma', 'cobro'] as const) expect(desenlaceDe({ code, message: 'x' }, tipo)).toEqual({ tipo: 'esperar' });
    // What it cannot take as it is stays too, and is said (`test/cola.test.ts`).
    expect(desenlaceDe({ code: '22023', message: 'x' }, 'toma')).toEqual({ tipo: 'noEntra' });
    const frase = /raise exception '(take_order: you do not work at that place)'/.exec(sql('0114_a_kitchens_orders.sql'))?.[1];
    expect(desenlaceDe({ code: '42501', message: frase }, 'toma')).toEqual({ tipo: 'final', falla: 'sesion' });
  });

  it('is in her list at once, charged, and stops being hers to draw once the database has it', () => {
    const leidos: Pedidos = { seOfrecen: true, hoy: HOY, pedidos: [] };
    const envios = (...n: Nuevo[]) => cola(...n).envios as readonly DeUnPedido[];
    const [solo] = pedidosConCola(leidos, envios(toma)).pedidos;
    expect(solo).toMatchObject({ id: 'p1', folio: 'B1', dia: HOY, estado: 'tomado', total: 4100, debe: 4100 });
    const [pagado] = pedidosConCola(leidos, envios(toma, cobro())).pedidos;
    expect([pagado?.debe, pagado?.pagos.map(pagoTexto)]).toEqual([0, ['Efectivo $41 · propina $4']]);
    const [ido] = pedidosConCola(leidos, envios(toma, cancela)).pedidos;
    expect(ido).toMatchObject({ estado: 'cancelado', debe: 0, porque: 'Se fue' });
    // The answer came and the send has not left yet: the payment is counted once, the order drawn once.
    expect(pedidosConCola({ ...leidos, pedidos: [pagado!] }, envios(toma, cobro())).pedidos).toEqual([pagado]);
    // Another day's list never gets today's.
    expect(pedidosConCola(leidos, envios(toma), '2026-12-26').pedidos).toEqual([]);
  });
});

describe('what is still to charge', () => {
  const FILA = { id: 'p', location_id: 'x', day: HOY, folio: '1', channel: 'mostrador', eat: 'llevar', label: null, note: null, state: 'entregado', due_at: null, taken_at: at(5).toISOString(), ready_at: null, delivered_at: null, taken_by: null, total: '50.00', due: '50.00', payments: [], lines: [] };
  const uno = (id: string, parte: object = {}) => pedidoFrom({ ...FILA, id, ...parte }) as Pedido;
  const lista = (...pedidos: Pedido[]): Pedidos => ({ seOfrecen: true, hoy: HOY, pedidos });

  it('is every order that owes or is owed, of any day, once, as today’s list has it', () => {
    const viejo = uno('v', { taken_at: las(9, 0, 20).toISOString(), due: '10.50' });
    const deben = losPorCobrar(lista(uno('a'), uno('b', { due: '0.00' }), uno('c', { due: '-5.00' })), lista(viejo, uno('b'), uno('a')));
    expect(deben.map((p) => [p.id, p.debe])).toEqual([['v', 1050], ['a', 5000], ['c', -500]]);
    expect(losPorCobrar(lista(uno('a')), undefined).map((p) => p.id)).toEqual(['a']);
  });

  it('an answer older than the money says nothing of what is owed', () => {
    const { due: _1, payments: _2, ...antes } = FILA;
    const p = pedidoFrom(antes) as Pedido;
    expect([p.debe, p.pagos, losPorCobrar(lista(p), undefined)]).toEqual([null, [], []]);
  });
});

describe('a discount on the account (card 142)', () => {
  it('⚠️ is in whole pesos, all of it when it is a courtesy, and never more than there is', () => {
    expect([10, 20, 100].map((porciento) => descuentoDe(20450, { cuanto: { porciento } }))).toEqual([2000, 4100, 20450]);
    expect(descuentoDe(5000, { cuanto: { centavos: 9000 } })).toBe(5000);
  });

  it('follows the account as it changes', () => {
    const como = { descuento: { cuanto: { porciento: 10 }, porque: 'Promoción' } };
    const uno = [renglonSuelto('a', 'Pan', 10000, 1)];
    const total = (carro: Parameters<typeof cuentasDe>[0], c: Pick<typeof COMO_VA, 'descuento'>) => cuentasDe(carro, { ...COMO_VA, ...c }, [], at(0)).total;
    expect([total(uno, como), total(sumar(uno, 'a', 1), como), total(uno, { descuento: null })]).toEqual([9000, 18000, 10000]);
  });
});

describe('⚠️ what cannot be charged', () => {
  const bien = { parteMal: false, montoMal: false, sinCaja: false };
  const c = { metodo: 'efectivo' as const, recibido: null, propina: 0, parte: null };
  it('up to $99,999.99 in each amount: what is owed, the tip and what she was handed', () => {
    expect(noSeCobra(5500, c, bien)).toBeNull();
    expect(noSeCobra(5500, { ...c, recibido: 9_999_999 }, bien)).toBeNull();
    expect(noSeCobra(5500, { ...c, recibido: 16_550_550 }, bien)).toBe('Escribe una cantidad de hasta $99,999.99.');
    expect(noSeCobra(5500, { ...c, metodo: 'tarjeta', propina: { centavos: 10_000_000 } }, bien)).toBe('Escribe una cantidad de hasta $99,999.99.');
    expect(noSeCobra(12_000_000, c, bien)).toBe('Se cobra hasta $99,999.99 cada vez. Toca «Pagar en partes».');
    expect(noSeCobra(12_000_000, { ...c, parte: 9_999_999 }, bien)).toBeNull();
    expect(noSeCobra(12_000_000, { ...c, parte: 10_000_000 }, bien)).toBe('Escribe una cantidad de hasta $99,999.99.');
    expect(billetesPara(9_990_000).every((b) => b <= 9_999_999)).toBe(true);
  });
  it('and what it said before: a part, a figure, what is missing', () => {
    expect([noSeCobra(5500, { ...c, parte: 6000 }, bien), noSeCobra(5500, c, { ...bien, montoMal: true }), noSeCobra(5500, { ...c, recibido: 5000 }, bien)]).toEqual(['Escribe una cantidad de hasta $55.', 'Escribe una cantidad, como 50 o 50.50.', 'No alcanza: falta $5.']);
  });
  it('⚠️ cash with no till said, and only cash', () => {
    const sin = { ...bien, sinCaja: true };
    expect(noSeCobra(5500, c, sin)).toBe('Elige en cuál caja entra el efectivo.');
    expect([noSeCobra(5500, { ...c, metodo: 'tarjeta' }, sin), noSeCobra(5500, { ...c, metodo: 'transferencia' }, sin)]).toEqual([null, null]);
  });
});

describe('handed over as it is charged', () => {
  const ya = (parte: Partial<typeof COMO_VA>, comandas = false) => seEntregaAlCobrar({ ...COMO_VA, ...parte }, comandas);
  it('⚠️ there and then, with no Comandas; never what is cooked after it is charged', () => {
    expect([ya({}), ya({ tipo: 'aqui' }), ya({ nombre: '  ' })]).toEqual([true, true, true]);
    expect([ya({ tipo: 'telefono' }), ya({ tipo: 'app' }), ya({ nombre: 'Ana' }), ya({}, true)]).toEqual([false, false, false, false]);
  });
});
