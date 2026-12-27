// Card E3-11: what was charged added up one way and another, and a closed till as a sheet (`@/lib/ventas`). What the database
// answers is `docs/checks/156-till-contract.sh`'s and `supabase/tests/0125_…`'s.
import { describe, expect, it } from 'vitest';

import { ventasFrom, type Caja, type Venta } from '@/api/caja';
import { corteDe, porCanal, porMetodo, porPersona, totalDeVentas } from '@/lib/ventas';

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
  it('an answer half read is not read', () => {
    expect(ventasFrom({ sales: [{ by: 'a', channel: 'wera', method: 'efectivo', payments: 1, charged: '1.00', tips: '0.00', refunded: '0.00' }], tills: [] })).toBeUndefined();
    expect(ventasFrom({ sales: [], tills: [] })).toEqual({ ventas: [], cajas: [] });
  });
});

describe('a till closed, as a sheet', () => {
  const las = (h: number, dia = 27) => new Date(2026, 11, dia, h, 5);
  const caja = (parte: Partial<Caja> = {}): Caja => ({
    id: 'c', lugar: 'l', nombre: 'Caja', abiertaEn: las(9), cerradaEn: las(18), fondo: 50000, abrio: 'Mari', debe: null,
    movimientos: [{ id: 'm', que: 'retiro', monto: 12000, porque: 'Compras', en: las(12), quien: null }, { id: 'n', que: 'entrada', monto: 2000, porque: 'Más cambio', en: las(13), quien: null }],
    conteos: [{ id: 'k', cierra: true, contado: 108000, nota: 'Falta un vale', en: las(18), quien: 'Beto', debia: 110000, diferencia: -2000, tarde: 0 }], ...parte,
  });
  const dice = (c: Caja) => corteDe('Fonda Doña Mari', c)?.map((r) => (r.k === 'raya' ? '—' : 'monto' in r ? `${r.texto} ${r.monto}` : r.texto));
  it('⚠️ adds up: the float, the cash sold and each movement come to what there should have been', () => {
    expect(dice(caja())).toEqual([
      'Fonda Doña Mari', 'Corte de caja', '27 de diciembre de 2026, 9:05 a 18:05', 'La cerró Beto', '—', 'Empezó con $500', 'Cobrado en efectivo $700', 'Salió · Compras −$120', 'Entró · Más cambio $20', '—',
      'Debía haber $1,100', 'Se contaron $1,080', 'Faltan $20', '“Falta un vale”',
    ]);
  });
  it('one closed past midnight says both days', () => expect(dice(caja({ abiertaEn: las(18, 26) }))?.[2]).toBe('26 de diciembre de 2026, 18:05 a 27 de diciembre de 2026, 18:05'));
  it('⚠️ to who was not told what there should have been, there is no sheet', () => {
    expect(corteDe('K', caja({ conteos: [{ id: 'k', cierra: true, contado: 1, nota: null, en: las(18), quien: null, debia: null, diferencia: null, tarde: null }] }))).toBeNull();
    expect(corteDe('K', caja({ conteos: [] }))).toBeNull();
  });
});
