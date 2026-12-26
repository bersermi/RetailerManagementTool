import { describe, expect, it } from 'vitest';

import { CAMPOS_DEL_SELLO, leerSello } from '@/api/sello';
import { PAUSA_MS, leerTecla, selloEn, type Lectura } from '@/lib/lector';

// A QR reader types: what is its, what is a person's, and a seal read on a Spanish keyboard.
const SELLO = ['s1', 'a'.repeat(32), 'b'.repeat(32), '1', '347', '1798300000', 'efectivo', 'llevar', '1', '65.00', '', '0', 'Mole%20con%20arroz', 'c'.repeat(20)].join('|');

function escribir(texto: string, cada = 5) {
  let lectura: Lectura | null = null;
  const sueltas: string[] = [];
  const enteras: string[] = [];
  [...texto].forEach((key, i) => {
    const paso = leerTecla(lectura, key, i * cada);
    lectura = paso.tipo === 'sigue' ? paso.lectura : null;
    if (paso.tipo === 'suelta') sueltas.push(key);
    if (paso.tipo === 'entera') enteras.push(paso.texto);
  });
  return { sueltas, enteras };
}

describe('a QR reader at the counter', () => {
  it('the seal of this test is one the app reads', () => {
    expect(SELLO.split('|')).toHaveLength(CAMPOS_DEL_SELLO);
    expect(leerSello(SELLO)).not.toBeNull();
  });

  it('takes the whole seal, none of its digits as a typed code, before any Enter', () => {
    expect(escribir(SELLO)).toEqual({ sueltas: [], enteras: [SELLO] });
  });

  it('puts the separator back when a Spanish keyboard changed it', () => {
    for (const signo of ['}', '°', 'ç', ']']) expect(escribir(SELLO.replaceAll('|', signo)).enteras).toEqual([SELLO]);
  });

  it('leaves a person her three digits, and gives them back after a stray letter and a pause', () => {
    expect(escribir('347')).toEqual({ sueltas: ['3', '4', '7'], enteras: [] });
    expect(escribir('s347', PAUSA_MS + 1).sueltas).toEqual(['3', '4', '7']);
  });

  it('hands over what an unknown QR said when its Enter comes, to be refused', () => {
    const lectura = { texto: 'shttps://otra', en: 0 };
    expect(leerTecla(lectura, 'Enter', 10)).toEqual({ tipo: 'entera', texto: 'shttps://otra' });
    expect(leerSello('shttps://otra')).toBeNull();
    expect(selloEn('s1|corto')).toBeNull();
  });
});
