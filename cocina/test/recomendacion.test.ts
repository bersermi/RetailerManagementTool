import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import type { Listing } from '@/api/listing';
import type { Numeros } from '@/api/numeros';
import { DESDE_CUANTOS, recomendacionDe, type EntradaDeRecomendacion } from '@/lib/recomendacion';
import { ES } from '@/strings';

// Card wera-mx/pendientes#78: *Te recomendamos hoy*. The database's side of the count is `test/numeros.test.ts`'s.
const ahora = new Date(2026, 11, 26, 10, 0);
const oferta = (dia: number, withdrawnAt: Date | null = null): Listing => ({
  id: `o${dia}`,
  placeId: 'l',
  start: new Date(2026, 11, dia, 14),
  end: new Date(2026, 11, dia, 17),
  createdAt: new Date(2026, 11, dia, 9),
  withdrawnAt,
  desechableCentavos: null,
  lines: [],
});
const numeros = (cards_one_away: number | null) => ({ dia: { cards_one_away } }) as unknown as Numeros;
const entrada = (over: Partial<EntradaDeRecomendacion> = {}): EntradaDeRecomendacion => ({
  duena: true,
  numeros: numeros(12),
  tarjetaAbierta: true,
  listings: [oferta(24)],
  ahora,
  ...over,
});

describe('Te recomendamos hoy', () => {
  it('says how many are one stamp away on a day she has not published', () => {
    expect(recomendacionDe(entrada())).toEqual({ vecinos: 12 });
    expect(ES.recomendacion.aUnSello('12')).toBe('12 vecinos están a un sello de su premio');
  });

  it('⚠️ from five, never under — even when the database sends a smaller count', () => {
    expect(DESDE_CUANTOS).toBe(5);
    expect(recomendacionDe(entrada({ numeros: numeros(5) }))).toEqual({ vecinos: 5 });
    for (const n of [4, 1, 0, null]) expect(recomendacionDe(entrada({ numeros: numeros(n) })), String(n)).toBeNull();
  });

  it('is the owner’s, over an open card, and waits for what it reads', () => {
    expect(recomendacionDe(entrada({ duena: false }))).toBeNull();
    expect(recomendacionDe(entrada({ tarjetaAbierta: false }))).toBeNull();
    expect(recomendacionDe(entrada({ numeros: undefined }))).toBeNull();
    expect(recomendacionDe(entrada({ listings: undefined }))).toBeNull();
  });

  it('is gone once she publishes, back if she undoes it, and never there before her first offer', () => {
    expect(recomendacionDe(entrada({ listings: [oferta(24), oferta(26)] }))).toBeNull();
    expect(recomendacionDe(entrada({ listings: [oferta(24), oferta(26, new Date(2026, 11, 26, 9, 0, 5))] }))).toEqual({ vecinos: 12 });
    expect(recomendacionDe(entrada({ listings: [] }))).toBeNull();
  });

  it('is asked for wherever her card is open, whether or not she uses *Tus números*', () => {
    const hoy = readFileSync(fileURLToPath(new URL('../src/app/(cocina)/(tabs)/index.tsx', import.meta.url)), 'utf8');
    expect(hoy).toMatch(/pideNumeros = [^;]*\(duena && tarjetaDeHoy\?\.open === true\);/);
  });

  it('⚠️ Hoy feeds it today’s read alone, and its one button opens Publicar', () => {
    const hoy = readFileSync(fileURLToPath(new URL('../src/app/(cocina)/(tabs)/index.tsx', import.meta.url)), 'utf8');
    expect(hoy).toContain('numeros: numerosDeHoy,');
    expect(hoy).toMatch(/<Recomendacion vecinos=\{recomendacion\.vecinos\} onPublicar=\{\(\) => router\.push\('\/publicar'\)\} \/>/);
  });
});
