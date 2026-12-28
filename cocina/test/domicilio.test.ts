import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { conDomicilio, deEseLugar, delLugar, domicilioErrorMessage, domicilioFrom, domicilioGuardadoFrom, domicilioPayload, domiciliosFrom } from '@/api/domicilio';
import type { LoQueUsa, Servicio } from '@/api/servicios';
import type { Sucursal } from '@/api/sucursales';
import { COLONIA_HASTA, COMOS, ZONAS_HASTA, borradorDe, cambio, conRenglon, kilometros, ofreceGratis, revisar, type Borrador } from '@/lib/domicilio';
import { conMosaico, detalleDe, elegibles, filasDe, mosaicosDe } from '@/lib/loQueUsas';
import { menuDe } from '@/navigation/menu';
import { ES } from '@/strings';

// ============================================================================
// WHAT SHE CHARGES TO DELIVER. Card 213 of the board, on `0152`.
// ============================================================================

const MIGRATIONS = fileURLToPath(new URL('../../supabase/migrations', import.meta.url));
const sql = readFileSync(join(MIGRATIONS, readdirSync(MIGRATIONS).find((f) => f.endsWith('_what_it_costs_to_deliver.sql')) ?? 'none'), 'utf8');

const NADA: Borrador = { como: null, costo: '', minimo: '', gratisDesde: '', colonias: [], distancias: [] };
const ANTES = { lugarId: 'l', version: 'v1' };
const r = (id: string, que: string, costo = '') => ({ id, que, costo });
const falta = (b: Partial<Borrador>) => {
  const x = revisar({ ...NADA, ...b }, ANTES);
  return 'falta' in x ? x.falta : null;
};
const queda = (b: Partial<Borrador>) => {
  const x = revisar({ ...NADA, ...b }, ANTES);
  if ('falta' in x) throw new Error(x.falta);
  return x.domicilio;
};
const F = ES.domicilio.falta;

describe('what she types', () => {
  it('two taps are enough for who does not charge, or says it each time', () => {
    for (const como of ['gratis', 'cotizar'] as const) expect(queda({ como })).toEqual({ ...ANTES, como, costo: null, minimo: null, gratisDesde: null, zonas: [] });
  });
  it('nothing chosen, or one amount without it', () => {
    expect(falta({})).toBe(F.como);
    expect(falta({ como: 'fijo' })).toBe(F.costo);
    for (const costo of ['abc', '-5', '100000', '1.234']) expect(falta({ como: 'fijo', costo })).toBe(F.costoRaro);
    expect(queda({ como: 'fijo', costo: ' $1,025.5 ' }).costo).toBe(102550);
  });
  it('⚠️ an empty amount is said in each order, and zero is for nothing: never the same', () => {
    expect(queda({ como: 'colonia', colonias: [r('a', '  Centro '), r('b', 'Roma', '0'), r('c', 'Del Valle', '25')] }).zonas).toEqual([
      { id: 'a', colonia: 'Centro', costo: null },
      { id: 'b', colonia: 'Roma', costo: 0 },
      { id: 'c', colonia: 'Del Valle', costo: 2500 },
    ]);
  });
  it('a neighbourhood once, with its name, and at least one', () => {
    expect(falta({ como: 'colonia' })).toBe(F.colonias);
    expect(falta({ como: 'colonia', colonias: [r('a', '')] })).toBe(F.colonias);
    expect(falta({ como: 'colonia', colonias: [r('a', '', '20')] })).toBe(F.colonia);
    expect(falta({ como: 'colonia', colonias: [r('a', 'Centro'), r('b', ' centro ')] })).toBe(F.repetida('centro'));
    expect(falta({ como: 'colonia', colonias: [r('a', 'Centro', 'x')] })).toBe(F.costoRaroDe('Centro'));
    expect(falta({ como: 'colonia', colonias: [r('a', 'x'.repeat(COLONIA_HASTA + 1))] })).toBe(F.larga(COLONIA_HASTA));
    expect(falta({ como: 'colonia', colonias: Array.from({ length: ZONAS_HASTA + 1 }, (_, i) => r(String(i), `C${i}`)) })).toBe(F.muchas(ZONAS_HASTA));
  });
  it('distances, nearest first however she wrote them', () => {
    expect(['3', '2.5', '2,5', ' 10 km', '3.0', '0', '0.0', '1000', 'x', '2.55'].map(kilometros)).toEqual(['3', '2.5', '2.5', '10', '3', null, null, null, null, null]);
    expect(queda({ como: 'distancia', distancias: [r('a', '10', '60'), r('b', '2.5', '20')] }).zonas).toEqual([
      { id: 'b', hasta: '2.5', costo: 2000 },
      { id: 'a', hasta: '10', costo: 6000 },
    ]);
    expect(falta({ como: 'distancia', distancias: [r('a', '3'), r('b', '3.0')] })).toBe(F.distanciaRepetida('3'));
    expect(falta({ como: 'distancia', distancias: [r('a', 'cerca')] })).toBe(F.distanciaRara);
    expect(falta({ como: 'distancia', distancias: [r('a', '', '5')] })).toBe(F.distancia);
    expect(falta({ como: 'distancia' })).toBe(F.distancias);
  });
  it('⚠️ changing how she charges keeps her other list, and what is wrong there does not stop her', () => {
    const b = { colonias: [r('a', 'Centro', '20'), r('x', '', '9')], distancias: [r('b', '3', '30')] };
    expect(queda({ como: 'distancia', ...b }).zonas).toEqual([{ id: 'a', colonia: 'Centro', costo: 2000 }, { id: 'b', hasta: '3', costo: 3000 }]);
    expect(queda({ como: 'gratis', costo: 'x', gratisDesde: 'x', ...b })).toMatchObject({ costo: null, gratisDesde: null });
  });
  it('the least she delivers and from how much it is free: an amount above zero, or none', () => {
    for (const x of ['0', 'mucho']) {
      expect(falta({ como: 'gratis', minimo: x })).toBe(F.minimo);
      expect(falta({ como: 'fijo', costo: '25', gratisDesde: x })).toBe(F.gratisDesde);
    }
    expect(queda({ como: 'fijo', costo: '25', minimo: '100', gratisDesde: '300' })).toMatchObject({ minimo: 10000, gratisDesde: 30000 });
    expect(COMOS.filter(ofreceGratis)).toEqual(['fijo', 'colonia', 'distancia']);
  });
  it('there is a line to write in, and one she never wrote in is not a change', () => {
    const b = conRenglon({ ...NADA, como: 'colonia' }, 'n');
    expect(b.colonias).toEqual([r('n', '')]);
    expect(conRenglon(b, 'm')).toBe(b);
    expect(cambio({ ...NADA, como: 'colonia' }, b)).toBe(false);
    expect(cambio(b, { ...b, colonias: [r('n', 'C')] })).toBe(true);
  });
});

describe('the contract, as the migration writes it', () => {
  const dicho = {
    location_id: 'l',
    version: 'v1',
    how: 'colonia',
    fee: null,
    least_order: '100.00',
    free_from: '300.50',
    areas: [
      { id: 'a', name: 'Centro', up_to_km: null, fee: '20.00' },
      { id: 'b', name: null, up_to_km: '2.5', fee: null },
    ],
  };
  it('the ways and the limits', () => {
    expect(sql).toContain(`how in (${COMOS.map((c) => `'${c}'`).join(', ')})`);
    expect(sql).toContain(`char_length(name) between 1 and ${COLONIA_HASTA}`);
    expect(sql).toContain(`servicio.menu_list(p_delivery, 'areas', ${ZONAS_HASTA})`);
  });
  it('read, shown, and sent back as it was, by the keys the database takes', () => {
    const d = domicilioFrom(dicho);
    if (d === null) throw new Error('unread');
    expect(borradorDe(d)).toEqual({ como: 'colonia', costo: '', minimo: '100', gratisDesde: '300.50', colonias: [r('a', 'Centro', '20')], distancias: [r('b', '2.5')] });
    const otra = revisar(borradorDe(d), d);
    expect(otra).toEqual({ domicilio: d });
    const envia = domicilioPayload(d);
    expect(envia).toEqual({ ...dicho, areas: [{ id: 'a', name: 'Centro', fee: '20.00' }, { id: 'b', up_to_km: '2.5', fee: null }] });
    for (const k of Object.keys(envia)) expect(sql).toContain(`'${k}'`);
  });
  it('she has not said yet', () => {
    expect(domiciliosFrom({ offered: true, places: [{ location_id: 'l', version: 'v', how: null }] })?.lugares).toEqual([
      { lugarId: 'l', version: 'v', como: null, costo: null, minimo: null, gratisDesde: null, zonas: [] },
    ]);
  });
  it('⚠️ one it cannot read is unread, never empty', () => {
    for (const mal of [{ how: 'otra' }, { fee: 20 }, { areas: [{ id: 'a' }] }, { version: 1 }]) {
      expect(domiciliosFrom({ offered: true, places: [{ ...dicho, ...mal }] })).toBeUndefined();
    }
    expect(domiciliosFrom({ places: [] })).toBeUndefined();
  });
  it('somebody else’s comes back, and is drawn in its place', () => {
    const g = domicilioGuardadoFrom({ saved: false, why: 'cambio', delivery: { ...dicho, version: 'v2' } });
    expect(g).toMatchObject({ guardado: false, domicilio: { version: 'v2' } });
    const todos = domiciliosFrom({ offered: true, places: [dicho] });
    expect(g === undefined ? null : conDomicilio(todos, g.domicilio)?.lugares[0]?.version).toBe('v2');
  });
  it('⚠️ each place charges its own: this phone’s when it is taken, the order’s when it is said again', () => {
    const todos = domiciliosFrom({ offered: true, places: [dicho, { ...dicho, location_id: 'm', how: 'gratis' }] });
    const s = { id: 'm', nombre: 'Sur', direccion: null, cerradaEn: null } as unknown as Sucursal;
    expect(delLugar(todos, { k: 'una' })?.lugarId).toBe('l');
    expect(delLugar(todos, { k: 'aqui', sucursal: s })?.como).toBe('gratis');
    expect(delLugar(todos, { k: 'aqui', sucursal: { ...s, id: 'x' } })).toBeUndefined();
    expect(delLugar(todos, { k: 'falta' })).toBeUndefined();
    expect(deEseLugar(todos, 'm')?.lugarId).toBe('m');
    expect(deEseLugar(todos, undefined)?.lugarId).toBe('l');
  });
  it('a refusal, said', () => {
    expect(domicilioErrorMessage({ code: 'TD024' })).toBe(ES.domicilio.apagado);
    expect(domicilioErrorMessage({ code: '42501', message: 'save_delivery: whoever runs the kitchen' })).toBe(ES.domicilio.noPuedes);
    expect(domicilioErrorMessage({ code: '22023', message: 'x' })).toBe(ES.domicilio.revisa);
  });
});

describe('where it lives', () => {
  const usa = (...on: Servicio[]): LoQueUsa => ({
    elecciones: Object.fromEntries(on.map((s) => [s, { estado: 'on' as const, desde: new Date('2026-12-27T12:00:00Z') }])),
    ofrecidos: ['pedidos', 'domicilio'],
    proximamente: false,
    pedidosDeMenu: 0,
  });
  it('offered to who uses her orders, and to nobody else', () => {
    expect(elegibles(usa())).toEqual(['pedidos']);
    expect(elegibles(usa('pedidos'))).toEqual(['pedidos', 'domicilio']);
  });
  it('⚠️ in *Mi cocina* alone: no tile on *Hoy*, no row in the wide menu', () => {
    const loQueUsa = usa('pedidos', 'domicilio');
    expect(conMosaico('domicilio')).toBe(false);
    expect(mosaicosDe(loQueUsa).map((m) => m.servicio)).toEqual(['pedidos']);
    expect(menuDe({ duena: true, promociones: true, numeros: true }, loQueUsa).map((f) => f.clave)).not.toContain('domicilio');
    const fila = filasDe(loQueUsa).find((f) => f.servicio === 'domicilio');
    expect(fila).toMatchObject({ usa: true, abre: '/domicilio' });
    expect(fila === undefined ? null : detalleDe(fila)).toBe('Cuánto cobras por llevar');
  });
});
