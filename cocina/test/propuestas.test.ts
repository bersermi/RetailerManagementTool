import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { POR_GIRO } from '@/api/pagina';
import { LO_QUE_MAX, type PromotionsRow } from '@/api/promociones';
import { PREMIO_MAX } from '@/api/tarjeta';
import { NUEVO, hastaDelBorrador, revisar, tiposDe } from '@/lib/promociones';
import { promocionIntacta, promocionPropuesta, tarjetaIntacta, tarjetaPropuesta } from '@/lib/propuestas';
import { borradorDe, revisarBorrador } from '@/lib/tarjeta';

// Card wera-mx/pendientes#79: a proposal over an empty form — always one she could send as it is, and never in the
// form before her tap.
const src = (path: string) => readFileSync(fileURLToPath(new URL(`../src/${path}`, import.meta.url)), 'utf8');

describe('the card it proposes', () => {
  it.each([null, 'giro-desconocido', ...Object.keys(POR_GIRO)])('can be opened as it is, for %s', (giro) => {
    const b = tarjetaPropuesta(giro);
    expect(revisarBorrador(b)).toBeNull();
    expect(b.premio.length).toBeLessThanOrEqual(PREMIO_MAX);
    expect([b.sellos, b.dias, b.condicion]).toEqual([8, 60, null]);
  });

  it('is offered over an empty form only, and gone at her first change', () => {
    const vacio = borradorDe(null);
    expect([vacio.premio, vacio.sellos, vacio.dias]).toEqual(['', null, null]);
    expect(tarjetaIntacta(vacio)).toBe(true);
    expect(tarjetaIntacta({ ...vacio, premio: 'U' })).toBe(false);
    expect(tarjetaIntacta({ ...vacio, sellos: 4 })).toBe(false);
    expect(tarjetaIntacta(tarjetaPropuesta(null))).toBe(false);
  });
});

describe('the first promotion it proposes', () => {
  // A Saturday, so *Dos semanas* holds Thursdays.
  const hoy = '2026-12-26';

  it.each([true, false])('can be published as it is, with her card open: %s', (abierta) => {
    const b = promocionPropuesta(abierta, 'giro-fonda');
    if (b === null) throw new Error('no proposal');
    const row = { card_open: abierta, promotions: [] } as unknown as PromotionsRow;
    expect(revisar(b, hoy, row, 'Fonda Lupita', null)).toBeNull();
    expect(b.loQue.length).toBeLessThanOrEqual(LO_QUE_MAX);
    expect(tiposDe(abierta)).toContain(b.tipo);
    expect(hastaDelBorrador(b, hoy)).toBe('2027-01-09');
  });

  it('is for her card’s holders only while her card is open', () => {
    expect(promocionPropuesta(true, null)?.tipo).toBe('clientes');
    expect(promocionPropuesta(false, null)?.tipo).toBe('dia');
  });

  it('is none where the food is not her trade’s', () => {
    expect(promocionPropuesta(true, 'giro-panaderia')).toBeNull();
    expect(promocionPropuesta(false, 'giro-cafeteria')).toBeNull();
    expect(promocionPropuesta(false, 'giro-taqueria')).toBeNull();
    expect(promocionPropuesta(true, 'giro-taqueria')?.tipo).toBe('clientes');
  });

  it('is offered over the empty form only', () => {
    expect(promocionIntacta(NUEVO)).toBe(true);
    expect(promocionIntacta({ ...NUEVO, loQue: 'M' })).toBe(false);
  });
});

describe('the screens', () => {
  it('draw it only the first time, over a form nobody has touched', () => {
    expect(src('app/(cocina)/preparar-tarjeta.tsx')).toMatch(/propuesta=\{primera \? tarjetaPropuesta\(kitchen\.giroPrincipal\) : null\}/);
    expect(src('ui/CamposDeTarjeta.tsx')).toMatch(/\{propuesta !== null && tarjetaIntacta\(borrador\) && \(\s*<Propuesta/);
    expect(src('app/(cocina)/nueva-promocion.tsx')).toMatch(/\{propuesta !== null && row\.promotions\.length === 0 && promocionIntacta\(b\) && \(\s*<Propuesta/);
  });

  it('and still open empty', () => {
    expect(src('app/(cocina)/preparar-tarjeta.tsx')).toContain('setBorrador(borradorDe(tarjeta.data.terms))');
    expect(src('app/(cocina)/nueva-promocion.tsx')).toContain('setBorrador(vieja === undefined ? NUEVO : borradorDe(');
  });
});
