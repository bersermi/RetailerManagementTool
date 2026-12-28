// Card E3-11: what was charged added up one way and another, and a closed till as a sheet (`@/lib/ventas`). What the database
// answers is `docs/checks/156-till-contract.sh`'s and `supabase/tests/0126_…`'s.
import { describe, expect, it } from 'vitest';

import { detalleDeVentasFrom, hojaDeCajaFrom, ventasFrom, type Caja, type DetalleDeVentas, type HojaDeCaja, type Venta } from '@/api/caja';
import {
  corteDe,
  cruzoDeDia,
  diasEntre,
  elMasFuerte,
  loQueMenosSeVende,
  porCanal,
  porDias,
  porHoras,
  porMetodo,
  porPersona,
  porSucursal,
  promedio,
  restoDelCorte,
  totalDeVentas,
} from '@/lib/ventas';
import { ES } from '@/strings';

const v = (parte: Partial<Venta>): Venta => ({ quien: 'Mari', canal: 'mostrador', metodo: 'efectivo', cobros: 1, cobrado: 0, propinas: 0, devuelto: 0, propinasDevueltas: 0, ...parte });
const DIA = [
  v({ cobrado: 20000, propinas: 1500, devuelto: 3000, propinasDevueltas: 500, cobros: 3 }),
  v({ metodo: 'tarjeta', cobrado: 9000 }),
  v({ quien: 'Beto', canal: 'rappi', metodo: 'plataforma', cobrado: 12000 }),
  v({ quien: null, canal: 'wera', metodo: 'algo_nuevo', cobrado: 500 }),
];

describe('what was charged', () => {
  it('⚠️ comes to the same added up any way, with what was given back off and the tips apart', () => {
    expect(totalDeVentas(DIA)).toEqual({ monto: 38500, propina: 1000, devuelto: 3000 });
    for (const por of [porMetodo, porCanal, porPersona]) expect(por(DIA).reduce((n, p) => n + p.monto, 0)).toBe(38500);
  });
  it('⚠️ an app’s is a line of its own, never cash; a word this build does not know is still counted', () => {
    expect(porMetodo(DIA).map((p) => [p.nombre, p.monto, p.propina, p.cobros])).toEqual([['Efectivo', 17000, 1000, 3], ['App de reparto', 12000, 0, 1], ['Tarjeta', 9000, 0, 1], ['Otra forma', 500, 0, 1]]);
    expect(porCanal(DIA).map((p) => p.nombre)).toEqual(['Mostrador', 'Rappi', 'Wera']);
    expect(porPersona(DIA).map((p) => p.monto)).toEqual([26000, 12000, 500]);
  });
  it('one place alone is no table; of several, each with its name, and one with none is still counted', () => {
    const de = (lugar: string, cobrado: number) => ({ lugar, cobrado, propinas: 100, cobros: 2 });
    const nombre = (l: string) => (l === 'n' ? 'Norte' : null);
    expect(porSucursal([de('n', 500)], nombre)).toEqual([]);
    expect(porSucursal([de('n', 500), de('x', 300)], nombre).map((p) => [p.nombre, p.monto, p.propina, p.cobros])).toEqual([['Norte', 500, 100, 2], [ES.sucursales.otra, 300, 100, 2]]);
  });
  it('an answer half read is not read', () => {
    expect(ventasFrom({ sales: [{ by: 'a', channel: 'wera', method: 'efectivo', payments: 1, charged: '1.00', tips: '0.00', refunded: '0.00' }], tills: [] })).toBeUndefined();
    expect(ventasFrom({ sales: [], tills: [] })).toEqual({ ventas: [], lugares: [], cajas: [] });
    expect(ventasFrom({ sales: null, tills: [] })).toEqual({ ventas: null, lugares: [], cajas: [] });
    expect(hojaDeCajaFrom({ cash: { charged: '1.00', tips: '0.00' }, others: [], outside: '0.00', shared: false, people: [] })).toBeUndefined();
  });
});

describe('a till closed, as a sheet', () => {
  const las = (h: number, dia = 27) => new Date(2026, 11, dia, h, 5);
  const caja = (parte: Partial<Caja> = {}): Caja => ({
    id: 'c', lugar: 'l', nombre: 'Caja', abiertaEn: las(9), cerradaEn: las(18), fondo: 50000, abrio: 'Mari', debe: null,
    movimientos: [{ id: 'm', que: 'retiro', monto: 12000, porque: 'Compras', en: las(12), quien: null }, { id: 'n', que: 'entrada', monto: 2000, porque: 'Más cambio', en: las(13), quien: null }],
    conteos: [{ id: 'k', cierra: true, contado: 108000, nota: 'Falta un vale', en: las(18), quien: 'Beto', debia: 110000, diferencia: -2000, tarde: 0, cerroLaOtra: false }], juntas: [], ...parte,
  });
  const pago = (cobrado: number, propinas = 0, devuelto = 0) => ({ cobrado, propinas, devuelto });
  const HOJA: HojaDeCaja = { efectivo: pago(65000, 5000), otras: [], sinCaja: 0, compartida: false, personas: [{ quien: 'Mari', ...pago(65000, 5000) }] };
  const dice = (c: Caja, h = HOJA) => corteDe('Fonda Doña Mari', c, h)?.map((r) => (r.k === 'raya' ? '—' : 'monto' in r ? `${r.texto} ${r.monto}` : r.texto));
  it('⚠️ adds up: the float, the cash sold and each movement come to what there should have been', () => {
    expect(dice(caja())).toEqual([
      'Fonda Doña Mari', 'Corte de caja', '27 de diciembre de 2026, 9:05 a 18:05', 'La cerró Beto', '—', 'Empezó con $500', 'Cobrado en efectivo $700', 'Salió · Compras −$120', 'Entró · Más cambio $20', '—',
      'Debía haber $1,100', 'Se contaron $1,080', 'Faltan $20', '“Falta un vale”',
    ]);
  });
  it('⚠️ what was charged some other way is under it, never in the drawer, and who charged comes to all of it', () => {
    const h: HojaDeCaja = {
      ...HOJA, otras: [{ metodo: 'tarjeta', ...pago(20000, 1000, 500) }, { metodo: 'plataforma', ...pago(12000) }], compartida: true, sinCaja: 0,
      personas: [{ quien: 'Mari', ...pago(77000, 5000) }, { quien: 'Beto', ...pago(20000, 1000, 500) }],
    };
    expect(dice(caja(), h)?.slice(14)).toEqual(['—', 'También se cobró', 'Tarjeta $205', 'App de reparto $120', 'Había otra caja abierta: lo que no es efectivo es de las dos.', '—', 'Quién cobró, con propinas', 'Mari $820', 'Beto $205']);
    const { otras, personas } = restoDelCorte(h);
    const suma = (l: readonly { monto: number }[]) => l.reduce((n, x) => n + x.monto, 0);
    expect(suma(personas)).toBe(70000 + suma(otras));
    expect(restoDelCorte({ ...HOJA, sinCaja: 9000 }).otras).toEqual([{ texto: 'Efectivo que no entró a una caja', monto: 9000 }]);
  });
  it('⚠️ two joined say so, by whom and when, and the count that no longer closes it stays (card 211)', () => {
    const junta = caja({
      juntas: [{ id: 'j', caja: 'd', nombre: 'Caja', abiertaEn: las(10), abrio: 'Luis', fondo: 50000, en: las(17), quien: 'Doña Mari', seSepara: true }],
      conteos: [...caja().conteos, { id: 'o', cierra: false, contado: 60000, nota: null, en: las(16), quien: 'Luis', debia: 100000, diferencia: -40000, tarde: 0, cerroLaOtra: true }],
    });
    const hoja = dice(junta) ?? [];
    expect(hoja.slice(4, 6)).toEqual(['Se abrió dos veces: también Luis, a las 10:05, con $500.', 'Las juntó Doña Mari, a las 17:05.']);
    expect(hoja).toContain('Cierre de la otra caja, 16:05 $600');
  });
  it('one closed past midnight says both days', () => expect(dice(caja({ abiertaEn: las(18, 26) }))?.[2]).toBe('26 de diciembre de 2026, 18:05 a 27 de diciembre de 2026, 18:05'));
  it('⚠️ to who was not told what there should have been, there is no sheet', () => {
    expect(corteDe('K', caja({ conteos: [{ id: 'k', cierra: true, contado: 1, nota: null, en: las(18), quien: null, debia: null, diferencia: null, tarde: null, cerroLaOtra: false }] }), HOJA)).toBeNull();
    expect(corteDe('K', caja({ conteos: [] }), HOJA)).toBeNull();
    const renglones = (sucursal: string | null) => (corteDe('K', caja(), HOJA, sucursal) ?? []).filter((r) => 'texto' in r && r.texto === 'Norte').length;
    expect([renglones('Norte'), renglones(null)]).toEqual([1, 0]);
  });
});

// Card E7-4: when, how many and what, on `0130`.
describe('the numbers of those days', () => {
  const D: DetalleDeVentas = {
    ventas: 3,
    dias: [{ dia: '2026-12-18', cobrado: -2000, propinas: -300, ventas: 0 }, { dia: '2026-12-19', cobrado: 20000, propinas: 500, ventas: 2 }, { dia: '2026-12-20', cobrado: 5000, propinas: 0, ventas: 1 }],
    horas: [{ hora: 9, cobrado: 3000, ventas: 1 }, { hora: 23, cobrado: 20000, ventas: 2 }],
    platillos: [
      { id: 'a', nombre: 'Tamal', cuantos: 9 }, { id: null, nombre: 'Pozole', cuantos: 8 }, { id: 'c', nombre: 'Agua', cuantos: 7 },
      { id: 'd', nombre: 'Flan', cuantos: 6 }, { id: 'e', nombre: 'Sopa', cuantos: 5 }, { id: null, nombre: ' café ', cuantos: 1 },
    ],
  };
  it('by day and by hour, in order; a day that gave back more than it charged has no bar', () => {
    expect(porDias(D).map((t) => [t.nombre, t.monto, t.parte])).toEqual([['Vie 18', -2000, 0], ['Sáb 19', 20000, 1], ['Dom 20', 5000, 0.25]]);
    expect(porHoras(D).map((t) => t.nombre)).toEqual(['De 9:00 a 10:00', 'De 23:00 a 0:00']);
    expect(elMasFuerte(porDias(D))?.nombre).toBe('Sáb 19');
    expect(elMasFuerte(porDias(D).slice(0, 1))).toBeNull();
  });
  it('what a sale comes to, and none with no sale or nothing left', () => {
    expect([promedio(10000, 3), promedio(0, 2), promedio(5000, 0)]).toEqual([3333, null, null]);
  });
  it('⚠️ what sells least is of her menu, nothing sold first, by its id or its name; not among the most sold, nor of a few days', () => {
    const menu = [['a', 'Tamal'], ['p', 'pozole'], ['f', 'Café'], ['g', 'Mole'], ['h', 'Guardado']].map(([id, nombre]) => ({ id: id ?? '', nombre: nombre ?? '', activo: id !== 'h' }));
    expect(loQueMenosSeVende(D, menu, 7)).toEqual([{ nombre: 'Mole', cuantos: 0 }, { nombre: 'Café', cuantos: 1 }]);
    expect(loQueMenosSeVende(D, menu, 1)).toEqual([]);
    expect(loQueMenosSeVende(D, undefined, 30)).toEqual([]);
    expect([diasEntre('2026-12-27', '2026-12-27'), diasEntre('2026-11-28', '2026-12-27')]).toEqual([1, 30]);
  });
  it('⚠️ a till open past midnight says its two days; one of a single day says nothing', () => {
    const caja = (dia: number): Caja => ({ id: 'c', lugar: 'l', nombre: 'Caja', abiertaEn: new Date(2026, 11, 19, 20), cerradaEn: new Date(2026, 11, dia, 23), fondo: 0, abrio: null, debe: null, movimientos: [], conteos: [], juntas: [] });
    expect(cruzoDeDia(caja(20))).toBe('Abrió Sáb 19 y cerró Dom 20. Arriba, cada cobro está en el día en que se hizo.');
    expect(cruzoDeDia(caja(19))).toBeNull();
  });
  it('an answer half read is not read', () => {
    const buena = { sales: 1, days: [{ day: '2026-12-19', charged: '1.00', tips: '0.00', sales: 1 }], hours: [{ hour: 9, charged: '1.00', sales: 1 }], dishes: [{ dish_id: null, name: 'Tamal', quantity: '1.5' }] };
    expect(detalleDeVentasFrom(buena)?.platillos).toEqual([{ id: null, nombre: 'Tamal', cuantos: 1.5 }]);
    for (const mala of [{ sales: undefined }, { hours: [{ hour: 24, charged: '1.00', sales: 1 }] }, { days: [{ day: 'hoy' }] }, { dishes: [{ name: 'Tamal', quantity: null }] }]) expect(detalleDeVentasFrom({ ...buena, ...mala })).toBeUndefined();
  });
});
