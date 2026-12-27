// Card E2-10: what the ticket says (`@/lib/ticket`), and that the picture this app writes is a PNG others can open (`@/lib/dibujo`).
import { inflateSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import type { Pedido, RenglonDePedido } from '@/api/pedidos';
import { anchoDe, base64De, enLineas, escribe, lienzo, pngDe, seEscribe } from '@/lib/dibujo';
import { dibujaTicket, ticketDe, ticketPng, tieneTicket, type Renglon } from '@/lib/ticket';
import { ES } from '@/strings';

const renglon = (parte: Partial<RenglonDePedido> = {}): RenglonDePedido => ({
  id: 'r', platillo: null, tamanoId: null, nombre: 'Comida', tamano: null, precio: 9000, cantidad: 1, nota: null, total: 9000, cancelado: false, cambiado: false, porque: null, elecciones: [], ...parte,
});
const pago = (parte: Partial<Pedido['pagos'][number]> = {}) => ({ id: 'p', devuelve: null, metodo: 'efectivo', monto: 9000, propina: 0, recibido: null, ...parte });
const pedido = (parte: Partial<Pedido> = {}): Pedido => ({
  id: 'x', dia: '2026-12-27', folio: '38', canal: 'mostrador', comer: 'aqui', nombre: null, nota: null, estado: 'tomado', paraLas: null, tomadoEn: new Date(2026, 11, 27, 14, 5), listoEn: null, entregadoEn: null,
  tomadoPor: null, canceladoEn: null, canceladoPor: null, porque: null, total: 9000, debe: 0, pagos: [pago()], descuentos: [], renglones: [renglon()], ...parte,
});
const dice = (rs: readonly Renglon[]) => rs.map((r) => (r.k === 'raya' ? '—' : 'monto' in r ? `${r.texto} ${r.monto}` : r.texto));

describe('what it says', () => {
  it('her kitchen, the dishes, the total, how it was paid, and that it is no invoice', () => {
    const p = pedido({
      total: 20700,
      renglones: [renglon({ cantidad: 2, total: 20400, tamano: 'Grande', elecciones: [{ opcion: null, grupo: 'Guisado', nombre: 'Mole', extra: 0 }, { opcion: null, grupo: 'Extras', nombre: 'Huevo', extra: 1200 }] }), renglon({ nombre: 'Agua', total: 2300 }), renglon({ nombre: 'Flan', cancelado: true })],
      descuentos: [{ id: 'd', monto: 2000, porque: 'Se quejó', quitado: false }, { id: 'e', monto: 500, porque: 'x', quitado: true }],
      pagos: [pago({ monto: 10000, propina: 1000 }), pago({ id: 'q', metodo: 'transferencia', monto: 10700 })],
    });
    expect(dice(ticketDe('Fonda Doña Mari', p))).toEqual([
      'Fonda Doña Mari', 'Pedido 38', '27 de diciembre de 2026, 14:05', '—', '2 × Comida $204', 'Grande · Mole · Huevo + $12', '1 × Agua $23', '—',
      'Subtotal $227', 'Descuento −$20', 'Total $207', 'Propina $10', 'Efectivo $110', 'Transferencia $107', '—', ES.ticket.noEsFactura,
    ]);
  });
  it('with several places, whose it is, under her kitchen’s name; and never the same name twice', () => {
    expect(dice(ticketDe('La Güera', pedido(), 'Norte')).slice(0, 2)).toEqual(['La Güera', 'Norte']);
    expect(ticketDe('La Güera', pedido(), 'La Güera')).toEqual(ticketDe('La Güera', pedido()));
  });
  it('⚠️ nothing of who ordered, of what was noted, nor of why', () => {
    const p = pedido({ nombre: 'Ana', nota: 'sin sal', tomadoPor: 'Mari', renglones: [renglon({ nota: 'bien cocido' })], descuentos: [{ id: 'd', monto: 100, porque: 'Se quejó', quitado: false }] });
    expect(dice(ticketDe('K', p)).join(' ')).not.toMatch(/Ana|sal|Mari|cocido|quej/);
  });
  it('what is still owed and what was given back', () => {
    expect(dice(ticketDe('K', pedido({ debe: 4000, pagos: [pago({ monto: 5000 })] })))).toContain('Falta pagar $40');
    expect(dice(ticketDe('K', pedido({ pagos: [pago({ monto: 9000, propina: 500 }), pago({ id: 'z', devuelve: 'p', monto: 1000, propina: 500 })] })))).toEqual(expect.arrayContaining(['Efectivo $95', 'Devuelto: Efectivo −$15']));
  });
  it('there is none before the first payment, nor once it is cancelled', () => {
    expect([pedido(), pedido({ pagos: [] }), pedido({ estado: 'cancelado' }), pedido({ pagos: [pago({ metodo: 'plataforma' })] })].map(tieneTicket)).toEqual([true, false, false, false]);
  });
});

describe('the letters', () => {
  it('Spanish is whole; an emoji is left out and a letter Archivo lacks loses its accent', () => {
    expect(seEscribe('¿Ñandú, güera?  ¡Sí! “Áéíóú” ½ −$1,234.50 ×')).toBe('¿Ñandú, güera? ¡Sí! “Áéíóú” ½ −$1,234.50 ×');
    expect(seEscribe('🌮 Tacos ǎ 👩‍🍳')).toBe('Tacos a');
    for (const c of 'ABCÑÁÉÍÓÚÜabcñáéíóúü') expect(seEscribe(c, 'titulo')).toBe(c);
  });
  it('an accent typed apart is one letter', () => expect(seEscribe('Cafe\u0301')).toBe('Café'));
  it('every figure is as wide as another', () => expect(new Set([...'0123456789'].map((c) => anchoDe(c, 'texto', 40))).size).toBe(1));
  it('no line is wider than the paper, and no letter is lost', () => {
    const largo = 'Chilaquiles verdes con huevo y ' + 'x'.repeat(90);
    const lineas = enLineas(largo, 'texto', 48, 400);
    expect(Math.max(...lineas.map((l) => anchoDe(l, 'texto', 48)))).toBeLessThanOrEqual(400);
    expect(lineas.join('').replaceAll(' ', '')).toBe(largo.replaceAll(' ', ''));
  });
});

describe('the picture', () => {
  /** Read back by the standard's rules and Node's own unzip, which refuses a wrong sum: 16 tones, each row told from the one above. */
  const abre = (png: Uint8Array) => {
    const b = Buffer.from(png);
    const trozos = new Map<string, Buffer>();
    for (let i = 8; i < b.length; i += b.readUInt32BE(i) + 12) trozos.set(b.toString('latin1', i + 4, i + 8), b.subarray(i + 8, i + 8 + b.readUInt32BE(i)));
    const [ihdr, paleta, idat] = [trozos.get('IHDR')!, trozos.get('PLTE')!, trozos.get('IDAT')!];
    const [width, height] = [ihdr.readUInt32BE(0), ihdr.readUInt32BE(4)];
    const largo = Math.ceil(width / 2);
    const filas = inflateSync(idat);
    const tonos: number[] = [];
    const antes = new Uint8Array(largo);
    for (let f = 0; f < height; f += 1) {
      for (let i = 0; i < largo; i += 1) antes[i] = antes[i]! + filas[f * (largo + 1) + 1 + i]!;
      for (let x = 0; x < width; x += 1) tonos.push(x % 2 === 0 ? antes[x >> 1]! >> 4 : antes[x >> 1]! & 15);
    }
    return { firma: b.toString('latin1', 0, 8), fin: b.toString('hex', b.length - 8), sobran: filas.length - (largo + 1) * height, width, height, tonos, paleta: [...paleta] };
  };
  it('⚠️ another program opens it, point for point', () => {
    // Every tone, noise and long runs, on an odd width.
    const l = lienzo(333, 41);
    for (let i = 0; i < l.puntos.length; i += 1) l.puntos[i] = i % 7 === 0 || i < 900 ? 0 : (i * 7919) % 16;
    const leida = abre(pngDe(l, '#000000'));
    expect([leida.width, leida.height]).toEqual([333, 41]);
    expect(leida.tonos).toEqual([...l.puntos]);
    expect(leida.paleta).toEqual(Array.from({ length: 48 }, (_, i) => 255 - Math.floor(i / 3) * 17));
    // The sum of every picture's last piece is the same in the whole world.
    expect([leida.firma, leida.fin, leida.sobran]).toEqual(['\x89PNG\r\n\x1a\n', '49454e44ae426082', 0]);
  });
  it('a letter leaves its hole open', () => {
    const l = lienzo(100, 100);
    escribe(l, 'O', 'titulo', 100, 10, 90);
    const fila = [...l.puntos.subarray(5500, 5600)];
    const centro = Math.round(10 + anchoDe('O', 'titulo', 100) / 2);
    expect([fila[2], fila[centro], Math.max(...fila)]).toEqual([0, 0, 15]);
  });
  it('a long order is a long ticket, inside its margins and light enough to send', () => {
    const p = pedido({ renglones: Array.from({ length: 40 }, (_, i) => renglon({ id: String(i), nombre: `Enchiladas suizas de pollo con crema y queso número ${i}` })) });
    const l = dibujaTicket(ticketDe('Cocina económica y antojitos La Güera de Santa María', p));
    expect(l.alto).toBeGreaterThan(4000);
    expect(l.puntos.every((t, i) => t === 0 || (i % l.ancho >= 55 && i % l.ancho < l.ancho - 55))).toBe(true);
    const png = ticketPng('K', p);
    expect(png.length).toBeLessThan(600_000);
    expect(abre(png).width).toBe(900);
  });
  it('and its base64 is everybody\'s', () => {
    for (const n of [0, 1, 2, 3, 200]) {
      const b = Uint8Array.from({ length: n }, (_, i) => (i * 37) % 256);
      expect(base64De(b)).toBe(Buffer.from(b).toString('base64'));
    }
  });
});
