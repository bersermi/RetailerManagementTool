import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import type { CatalogEntry } from '@/api/catalog';
import { TAMANOS, cuantasHojas, dibujaHoja, letrerosDe, porHoja, type ComoSale, type Letrero, type Lienzo } from '@/letreros/hoja';
import { pdfDe } from '@/letreros/pdf';
import { ES } from '@/strings';

/** A canvas that writes down each text with the size it was asked in. A letter is half as wide as it is tall. */
function lienzo() {
  const textos: { texto: string; px: number; x: number; y: number }[] = [];
  const vacas: number[] = [];
  const px = (font: string) => Number(/([\d.]+)px/.exec(font)?.[1] ?? 0);
  const c = new Proxy({ font: '' } as Record<string, unknown>, {
    get(uno, clave) {
      if (clave === 'measureText') return (texto: string) => ({ width: texto.length * px(String(uno.font)) * 0.5 });
      if (clave === 'fillText') return (texto: string, x: number, y: number) => void textos.push({ texto, px: px(String(uno.font)), x, y });
      if (clave === 'drawImage') return () => void vacas.push(1);
      return clave in uno ? uno[clave as string] : () => undefined;
    },
  }) as unknown as Lienzo;
  return { c, textos, vacas };
}
const COLORES = { papel: 'p', tinta: 't', corte: 'c' };
const VACA = {} as CanvasImageSource;
const como = (tamano: ComoSale['tamano'], vaquita = true): ComoSale => ({ tamano, letra: 'mano', vaquita });
const uno: Letrero = { nombre: 'Jitomate saladet', centavos: 2650, unidad: 'kg' };

describe('a price sign', () => {
  it('says the price largest, with its cents and what it is for', () => {
    for (const tamano of ['grande', 'mediano', 'chico', 'anaquel'] as const) {
      const { c, textos } = lienzo();
      dibujaHoja(c, 850, 1100, [uno], 0, como(tamano), COLORES, VACA);
      expect(textos.map((t) => t.texto).join(' '), tamano).toMatch(/Jitomate.*saladet.*\$ 26 50$|Jitomate.*saladet el kilo \$ 26 50/);
      const mayor = [...textos].sort((a, b) => b.px - a.px)[0];
      expect(mayor?.texto, tamano).toBe('26');
    }
  });

  it('keeps every text on its sheet, however long the name and the price', () => {
    const largo: Letrero = { nombre: 'Mole Doña María original vaso chico de cristal reutilizable', centavos: 1234599, unidad: '500ml' };
    for (const tamano of ['mediano', 'chico', 'anaquel', 'lista'] as const) {
      const { c, textos } = lienzo();
      dibujaHoja(c, 850, 1100, Array.from({ length: porHoja(tamano) }, () => largo), 0, como(tamano), COLORES, VACA);
      for (const t of textos) {
        expect(t.y, `${tamano} ${t.texto}`).toBeGreaterThan(0);
        expect(t.y, `${tamano} ${t.texto}`).toBeLessThan(1100);
      }
    }
  });

  it('carries the cow only when she leaves it on, and never on a shelf’s small sign', () => {
    const vacas = (tamano: ComoSale['tamano'], vaquita: boolean) => {
      const hoja = lienzo();
      dibujaHoja(hoja.c, 850, 1100, [uno, uno], 0, como(tamano, vaquita), COLORES, VACA);
      return hoja.vacas.length;
    };
    expect([vacas('mediano', true), vacas('mediano', false), vacas('anaquel', true), vacas('lista', true)]).toEqual([2, 0, 0, 1]);
  });

  it('counts the sheets, and puts on each only its own', () => {
    expect(TAMANOS.map(porHoja)).toEqual([1, 4, 10, 24, 34]);
    expect([0, 4, 5].map((n) => cuantasHojas(n, 'mediano'))).toEqual([1, 1, 2]);
    const { c, textos } = lienzo();
    const cinco = Array.from({ length: 5 }, (_, i) => ({ ...uno, nombre: `Uno${i}` }));
    dibujaHoja(c, 850, 1100, cinco, 1, como('mediano'), COLORES, VACA);
    expect(textos.filter((t) => t.texto.startsWith('Uno')).map((t) => t.texto)).toEqual(['Uno4']);
  });

  it('is made only for a product that has a price', () => {
    const entry = (id: string, centavos: number | null) => ({ id, name: id, centavos, priceUnit: 'pza' }) as unknown as CatalogEntry;
    expect(letrerosDe([entry('a', 800), entry('b', null), entry('c', 900)], new Set(['a', 'b'])).map((l) => l.nombre)).toEqual(['a']);
  });

  it('has a word for every unit the app sells in', () => {
    expect(Object.keys(ES.letreros.unidad).sort()).toEqual(Object.keys(ES.units).sort());
  });

  it('writes by hand with `brand/letras/`’s own letters', () => {
    const bytes = (ruta: string) => readFileSync(new URL(ruta, import.meta.url)).toString('base64');
    expect(bytes('../src/letreros/letras/Mansalva-Regular.ttf')).toBe(bytes('../../brand/letras/Mansalva-Regular.ttf'));
  });
});

describe('the PDF of the sheets', () => {
  it('says where each of its parts begins, one page a sheet', () => {
    const pdf = pdfDe([1, 2].map((n) => ({ bytes: new Uint8Array([255, 216, n]), ancho: 10, alto: 13 })));
    const texto = Buffer.from(pdf).toString('latin1');
    expect(texto).toContain('/Count 2/Kids[3 0 R 6 0 R]');
    const lugares = [...texto.matchAll(/^(\d{10}) 00000 n /gm)].map((m) => Number(m[1]));
    expect(lugares).toHaveLength(8);
    lugares.forEach((lugar, i) => expect(texto.slice(lugar).startsWith(`${i + 1} 0 obj`)).toBe(true));
    const tabla = Number(/startxref\n(\d+)/.exec(texto)?.[1]);
    expect(texto.slice(tabla).startsWith('xref')).toBe(true);
  });
});
