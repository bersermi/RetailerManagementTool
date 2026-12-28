// Card 201: the month as a page to send (`@/lib/estado`). What the database adds up is `supabase/tests/0130_…`'s; how it prints is
// a phone's and a browser's to say.
import { describe, expect, it } from 'vitest';

import type { DetalleDeVentas, Venta } from '@/api/caja';
import { estadoHtml, mesDe, nombreDelMes, type DatosDelEstado } from '@/lib/estado';

const venta = (parte: Partial<Venta>): Venta => ({ quien: 'Mari Pérez', canal: 'mostrador', metodo: 'efectivo', cobros: 1, cobrado: 0, propinas: 0, devuelto: 0, propinasDevueltas: 0, ...parte });
const detalle: DetalleDeVentas = {
  ventas: 40,
  dias: [{ dia: '2026-11-03', cobrado: 100000, propinas: 5000, ventas: 30 }, { dia: '2026-11-04', cobrado: -2000, propinas: 0, ventas: 0 }, { dia: '2026-11-20', cobrado: 52000, propinas: 0, ventas: 10 }],
  horas: [{ hora: 9, cobrado: 50000, ventas: 10 }, { hora: 14, cobrado: 100000, ventas: 30 }],
  platillos: Array.from({ length: 60 }, (_, i) => ({ id: null, nombre: `Platillo ${i + 1}`, cuantos: 60 - i })),
};
const DATOS: DatosDelEstado = {
  nombre: 'Fonda <Doña> Mari', iniciales: 'FM', color: '#1C6B4B', logo: null, direccion: 'Dr. Atl 12, Santa María la Ribera', mes: { desde: '2026-11-01', hasta: '2026-11-30' },
  ventas: [venta({ cobrado: 102000, propinas: 5000, devuelto: 2000, cobros: 30 }), venta({ quien: 'Beto', canal: 'rappi', metodo: 'plataforma', cobrado: 50000, cobros: 10 })],
  cajas: [{ id: 'c', lugar: 'l', nombre: 'Caja', abiertaEn: new Date(2026, 10, 3, 9), cerradaEn: new Date(2026, 10, 3, 18), fondo: 50000, abrio: 'Mari Pérez', debe: null, movimientos: [], conteos: [{ id: 'k', cierra: true, contado: 148000, nota: 'Beto se llevó 20', en: new Date(2026, 10, 3, 18), quien: 'Beto', debia: 150000, diferencia: -2000, tarde: 0, cerroLaOtra: false }], juntas: [] }],
  detalle,
  comisiones: { cambia: true, porcientos: {}, pedidos: [] },
  lugares: [], sucursal: () => null, de: null,
  hecho: new Date(2026, 11, 27),
};
const hojas = (html: string) => html.split('<div class="pg').slice(1);
const llano = (html: string) => html.replace(/<style>.*<\/style>/s, '').replace(/<\/(td|th|h1|h2|h3|p|dt|dd|span|b|strong)>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ');

describe('which month', () => {
  it('the one going ends today; one gone, on its last day; and it crosses the year', () => {
    const ahora = new Date(2027, 0, 5, 0, 10);
    expect(mesDe(0, ahora)).toEqual({ desde: '2027-01-01', hasta: '2027-01-05' });
    expect(mesDe(1, ahora)).toEqual({ desde: '2026-12-01', hasta: '2026-12-31' });
    expect(mesDe(11, ahora)).toEqual({ desde: '2026-02-01', hasta: '2026-02-28' });
    expect(nombreDelMes(mesDe(1, ahora))).toBe('diciembre de 2026');
  });
});

describe('the page', () => {
  const html = estadoHtml(DATOS);
  it('⚠️ the first sheet reads alone, and its total is the one of every table', () => {
    const una = llano(hojas(html)[0] ?? '');
    for (const dice of ['noviembre de 2026', '1 al 30 de noviembre de 2026', '3 de noviembre, $1,000', 'Se cobró $1,500', '40 ventas, $37.50 en promedio cada una', 'Total 40 $1,500 $50', 'No es una factura.']) expect(una).toContain(dice);
    expect(llano(html)).toContain('Total del mes 40 $1,500 $50');
    expect(llano(html)).toContain('Total del mes 40 $1,500 ');
  });
  it('of every place, what each sold; of one, its name on every sheet and no table of the others', () => {
    const lugares = [{ lugar: 'l', cobrado: 100000, propinas: 0, cobros: 30 }, { lugar: 'm', cobrado: 50000, propinas: 0, cobros: 10 }];
    const sucursal = (l: string) => (l === 'l' ? 'Centro' : 'Norte');
    const todas = llano(estadoHtml({ ...DATOS, lugares, sucursal }));
    for (const dice of ['Centro 30 $1,000', 'Norte 10 $500']) expect(todas).toContain(dice);
    const una = estadoHtml({ ...DATOS, lugares: [], sucursal, de: 'l' });
    expect(llano(una)).not.toContain('Norte');
    for (const h of hojas(una)) expect(h).toContain('Centro');
  });
  it('⚠️ names nobody, nor says what was written of anybody; and what she typed is text, never markup', () => {
    for (const quien of ['Mari Pérez', 'Beto', 'se llevó']) expect(html).not.toContain(quien);
    expect(html).toContain('Fonda &lt;Doña&gt; Mari');
    expect(html).not.toContain('<Doña>');
  });
  it('every day of the month is there, a day that only gave back too', () => {
    const todo = llano(html);
    expect(todo).toContain('Mié 4 — −$20 —');
    expect(todo).toContain('Lun 30 — — —');
  });
  it('every dish is there once past the first ten, and each sheet has its number and no more rows than fit', () => {
    const todas = hojas(html);
    expect(todas.length).toBeGreaterThan(3);
    todas.forEach((h, i) => expect(h).toContain(`Hoja ${i + 1} de ${todas.length}`));
    for (const n of [11, 60]) expect(html.split(`<td>Platillo ${n}</td>`)).toHaveLength(2);
    for (const h of todas.slice(1)) expect((h.match(/<tr/g) ?? []).length * 17.5).toBeLessThan(792 - 34 - 26 - 30 - 22);
    // A total never stands alone on a sheet.
    for (const h of todas) for (const cuerpo of h.split('<tbody>').slice(1)) expect(cuerpo.startsWith('<tr class="total">')).toBe(false);
  });
  it('the first sheet holds a kitchen that sells everywhere: the most sold take what is left', () => {
    const canales = ['mostrador', 'mesa', 'telefono', 'whatsapp', 'rappi', 'uber', 'didi', 'otra', 'wera'];
    const una = hojas(estadoHtml({ ...DATOS, ventas: canales.map((canal, i) => venta({ canal, metodo: ['efectivo', 'tarjeta', 'transferencia', 'plataforma'][i % 4] ?? '', cobrado: 1000 })) }))[0] ?? '';
    expect((una.match(/<tbody>.*?<\/tbody>/gs) ?? []).join('').match(/<tr/g)?.length).toBeLessThanOrEqual(19);
  });
  it('⚠️ is measured in points, loads nothing, and with little to say has few sheets', () => {
    expect(html).not.toMatch(/\dpx|https?:|url\(/);
    expect(hojas(estadoHtml({ ...DATOS, cajas: [], detalle: { ...detalle, platillos: detalle.platillos.slice(0, 3) } }))).toHaveLength(3);
    expect(estadoHtml({ ...DATOS, color: 'red;}', logo: 'https://x/y.png' })).not.toMatch(/red;|https/);
  });
});
