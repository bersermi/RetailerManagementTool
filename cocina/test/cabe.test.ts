import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { ES } from '@/strings';
import { ANCHO_DE_CIFRA, ANCHO_DE_LETRA, hastaDondeCabe } from '@/theme/cabe';

const SRC = fileURLToPath(new URL('../src', import.meta.url));

describe('a word is never broken in the middle at large letters (card 211)', () => {
  it('how they pay: each fits its chip', () => {
    for (const palabra of Object.values(ES.cobrar.metodo)) {
      const hasta = hastaDondeCabe(palabra, 15, ANCHO_DE_LETRA) ?? 3.6;
      for (const parte of palabra.split(' ')) expect(parte.length * 15 * ANCHO_DE_LETRA * hasta, palabra).toBeLessThanOrEqual(280.001);
    }
  });

  it('a short word grows all the phone asks, and a long one is never smaller than it is written', () => {
    expect(hastaDondeCabe('Sí', 15, ANCHO_DE_LETRA)).toBeUndefined();
    expect(hastaDondeCabe('x'.repeat(60), 15, ANCHO_DE_LETRA)).toBe(1);
  });

  it('a day’s total fits its line, and stops where the titles do', () => {
    for (const total of ['$0.00', '$4,128.34', '$141,284.34']) {
      const hasta = hastaDondeCabe(total, 34, ANCHO_DE_CIFRA, 1.6) ?? 9;
      expect(total.length * 34 * ANCHO_DE_CIFRA * hasta).toBeLessThanOrEqual(280.001);
      expect(hasta).toBeLessThanOrEqual(1.6);
    }
  });

  it('every big number is drawn by @/ui/Cifra, but the day’s, whose size is held where it is', () => {
    const sueltas = readdirSync(SRC, { recursive: true, encoding: 'utf8' })
      .filter((f) => f.endsWith('.tsx') && /\bletraNumero\(/.test(readFileSync(`${SRC}/${f}`, 'utf8')))
      .sort();
    // The counter's number is drawn by a browser only, which has no phone letters; and a box's figure is typed on one line.
    expect(sueltas).toEqual(['app/(auth)/mostrador.web.tsx', 'ui/Campo.tsx', 'ui/Cifra.tsx', 'ui/DiaDeHoy.tsx']);
  });
});
