import { describe, expect, it } from 'vitest';

import { CAMPOS_DEL_SELLO, leerSello } from '@/api/sello';
import { DE_UN_CLIENTE, PAUSA_MS, leerTecla, selloEn, type FormaLeida, type Lectura } from '@/lib/lector';

// A QR reader types: what is its, what is a person's, and a seal read on a Spanish keyboard.
const SELLO = ['s1', 'a'.repeat(32), 'b'.repeat(32), '1', '347', '1798300000', 'efectivo', 'llevar', '1', '65.00', '', '0', 'Mole%20con%20arroz', 'c'.repeat(20)].join('|');

function escribir(texto: string, cada = 5, forma?: FormaLeida) {
  let lectura: Lectura | null = null;
  const sueltas: string[] = [];
  const enteras: string[] = [];
  [...texto].forEach((key, i) => {
    const paso = leerTecla(lectura, key, i * cada, forma);
    lectura = paso.tipo === 'sigue' ? paso.lectura : null;
    if (paso.tipo === 'suelta') sueltas.push(key);
    if (paso.tipo === 'entera') enteras.push(paso.texto);
  });
  return { sueltas, enteras, queda: lectura as Lectura | null };
}

describe('a QR reader at the counter', () => {
  it('the seal of this test is one the app reads', () => {
    expect(SELLO.split('|')).toHaveLength(CAMPOS_DEL_SELLO);
    expect(leerSello(SELLO)).not.toBeNull();
  });

  it('takes the whole seal, none of its digits as a typed code, before any Enter', () => {
    expect(escribir(SELLO)).toMatchObject({ sueltas: [], enteras: [SELLO] });
  });

  it('puts the separator back when a Spanish keyboard changed it', () => {
    for (const signo of ['}', '°', 'ç', ']']) expect(escribir(SELLO.replaceAll('|', signo)).enteras).toEqual([SELLO]);
  });

  it('leaves a person her three digits, and gives them back after a stray letter and a pause', () => {
    expect(escribir('347')).toMatchObject({ sueltas: ['3', '4', '7'], enteras: [] });
    expect(escribir('s347', PAUSA_MS + 1).sueltas).toEqual(['3', '4', '7']);
  });

  it('hands over what an unknown QR said when its Enter comes, to be refused', () => {
    const lectura = { texto: 'shttps://otra', en: 0 };
    expect(leerTecla(lectura, 'Enter', 10)).toEqual({ tipo: 'entera', texto: 'shttps://otra' });
    expect(leerSello('shttps://otra')).toBeNull();
    expect(selloEn('s1|corto')).toBeNull();
  });
});

describe('a customer’s card code, from the same reader', () => {
  const LLAVE = '3f2504e0-4f89-41d3-9a0c-0305e82c3301';
  const SUYO = `WERA1:v:${LLAVE}:482913`;
  const PREMIO = `${SUYO}:${LLAVE}`;

  it('waits for the reader to stop: her reward’s code begins the same', () => {
    const { sueltas, enteras, queda } = escribir(SUYO, 5, DE_UN_CLIENTE);
    expect({ sueltas, enteras }).toEqual({ sueltas: [], enteras: [] });
    expect(DE_UN_CLIENTE.quiza?.(queda?.texto ?? '')).toBe(SUYO);
    expect(leerTecla(queda, 'Enter', 200, DE_UN_CLIENTE)).toEqual({ tipo: 'entera', texto: SUYO });
    expect(escribir(PREMIO, 5, DE_UN_CLIENTE)).toMatchObject({ sueltas: [], enteras: [PREMIO] });
  });

  it('puts back the signs a Spanish keyboard changed', () => {
    expect(escribir(PREMIO.replaceAll(':', 'Ñ').replaceAll('-', "'"), 5, DE_UN_CLIENTE).enteras).toEqual([PREMIO]);
  });

  it('is not the kitchen’s own code, and leaves six typed digits alone', () => {
    expect(DE_UN_CLIENTE.quiza?.(`WERA1:c:${LLAVE}:482913`)).toBeNull();
    expect(escribir('482913', 5, DE_UN_CLIENTE).sueltas).toHaveLength(6);
  });
});
