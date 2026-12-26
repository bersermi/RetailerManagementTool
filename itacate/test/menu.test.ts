import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

import { MENU_OF, menuFrom, menuOfArgs } from '@/api/menu';
import { RENGLONES_A_LA_VISTA, aLaVista, actualizadoTexto, menuDe, precioDeMenu, type RenglonDeMenu } from '@/lib/menu';

// Card 75: her menu as a neighbour reads it, out of the text she wrote (`0109`).

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const uno = (linea: string): RenglonDeMenu => {
  const menu = menuDe(linea);
  expect(menu).toHaveLength(1);
  expect(menu[0].renglones).toHaveLength(1);
  return menu[0].renglones[0];
};
const plato = (nombre: string, precio: number | null = null, descripcion: string | null = null) => ({ nombre, descripcion, precio });
/** Every letter and digit of a text, in order: what may never be lost. */
const letras = (texto: string) => (texto.match(/[\p{L}\p{N}]/gu) ?? []).join('');

describe('the menu of the design', () => {
  const texto = '# Desayunos\nChilaquiles - verdes o rojos, con huevo $75\nMolletes $45\n# Bebidas\nAgua de jamaica $20';

  it('two sections, three dishes, a description and each price', () => {
    expect(menuDe(texto)).toEqual([
      { titulo: 'Desayunos', renglones: [plato('Chilaquiles', 7500, 'verdes o rojos, con huevo'), plato('Molletes', 4500)] },
      { titulo: 'Bebidas', renglones: [plato('Agua de jamaica', 2000)] },
    ]);
  });

  it('as another phone ends its lines', () => {
    expect(menuDe(texto.replace(/\n/g, '\r\n'))).toEqual(menuDe(texto));
    expect(menuDe(texto.replace(/\n/g, '\r'))).toEqual(menuDe(texto));
  });
});

describe('a price, last on the line', () => {
  it.each([
    ['Molletes $45', 4500],
    ['Molletes $ 45', 4500],
    ['Molletes $45.50', 4550],
    ['Molletes $45 pesos', 4500],
    ['Molletes 45 pesos', 4500],
    ['Molletes 45 PESOS', 4500],
    ['Molletes 45mxn', 4500],
    ['Molletes $45.', 4500],
    ['Molletes........$45', 4500],
    ['Molletes: $45', 4500],
    ['Molletes - $45', 4500],
    ['Molletes — $45', 4500],
    ['Molletes\t$45', 4500],
    ['Molletes\u00A0$45', 4500],
    ['Molletes $1,200', 120000],
    ['Molletes $1200', 120000],
    ['Molletes 1,200.50 pesos', 120050],
  ])('%s', (linea, precio) => {
    expect(uno(linea)).toEqual(plato('Molletes', precio));
  });

  it('a number in the name stays there', () => {
    expect(uno('Refresco 600 ml $20')).toEqual(plato('Refresco 600 ml', 2000));
    expect(uno('Combo 2 $90')).toEqual(plato('Combo 2', 9000));
  });

  it.each([
    'Refresco 600',
    'Chico $45 Grande $60',
    'Chico $45 - Grande $60',
    'Tacos 3 por $50',
    'Tacos 3 x $50',
    'Tacos 3x$50',
    'Pastel desde $80',
    'Con huevo + $10',
    'Botana de $45 a $60',
    'Molletes $45-60',
    'Molletes $45 c/u',
    'Molletes $45.5',
    'Flan ~$40~ $30',
    'Café US$20',
    '$45',
    'Precio: 1,2345 pesos',
  ])('⚠️ never guessed — as she wrote it: %s', (linea) => {
    expect(uno(linea)).toEqual(plato(linea));
  });
});

describe('what follows the dash', () => {
  it('any of the three dashes, with a space on each side', () => {
    for (const guion of ['-', '–', '—']) expect(uno(`Pozole ${guion} rojo $80`)).toEqual(plato('Pozole', 8000, 'rojo'));
    expect(uno('Pozole rojo-verde $80')).toEqual(plato('Pozole rojo-verde', 8000));
  });

  it('without a price too, and only the first dash splits', () => {
    expect(uno('Pozole - rojo - sábados')).toEqual(plato('Pozole', null, 'rojo - sábados'));
  });
});

describe('what WhatsApp adds', () => {
  it('its bullets and its bold go', () => {
    for (const linea of ['• Molletes $45', '- Molletes $45', '* Molletes $45', '▪ *Molletes* $45', '*Molletes $45*', '✅ '.slice(1) + 'Molletes $45']) {
      expect(uno(linea)).toEqual(plato('Molletes', 4500));
    }
    expect(menuDe('*# Desayunos*')).toEqual([{ titulo: 'Desayunos', renglones: [] }]);
  });

  it('an emoji stays whole, joined ones too', () => {
    expect(uno('👨‍🍳 Molletes 🌮 $45')).toEqual(plato('👨‍🍳 Molletes 🌮', 4500));
  });
});

describe('sections', () => {
  it('what comes before the first `#` has no title; a blank text is no menu', () => {
    expect(menuDe('Molletes $45\n\n#Bebidas\nAgua $20').map((s) => s.titulo)).toEqual([null, 'Bebidas']);
    expect(menuDe(' \n\t\n')).toEqual([]);
    expect(menuDe('')).toEqual([]);
  });

  it('a dish she numbered is not a section', () => {
    expect(uno('#1 Combo $50')).toEqual(plato('#1 Combo', 5000));
  });
});

describe('⚠️ no line is lost', () => {
  it('every letter and digit she wrote is on the page, in her order', () => {
    const texto = [
      'FONDA DOÑA MARI', '', '*DESAYUNOS* 🍳', '• Chilaquiles - verdes, rojos o *divorciados* $75', 'Huevos al gusto......$65.00',
      '# Comida corrida $85', 'Sopa, guisado y agua', '3 tacos x $50', 'Chico $20 / Grande $35', '_Pregunta por el postre_', '------',
      '#', 'Pedidos al otro número', '¡Gracias! 1,000 veces',
    ].join('\n');
    const visto = menuDe(texto)
      .flatMap((s) => [s.titulo ?? '', ...s.renglones.map((r) => r.nombre + (r.descripcion ?? '') + (r.precio === null ? '' : precioDeMenu(r.precio)))])
      .join(' ');
    // `$65.00` is drawn `$65`: the one thing written that is not written back.
    expect(letras(visto)).toBe(letras(texto.replace('$65.00', '$65')));
  });

  it('4,000 letters on one line are read at once', () => {
    for (const linea of ['a '.repeat(2000), '$'.repeat(4000), '1,'.repeat(2000), '- '.repeat(2000), '*a'.repeat(2000), '.'.repeat(3990) + ' $5x']) {
      const antes = performance.now();
      menuDe(linea);
      expect(performance.now() - antes).toBeLessThan(200);
    }
  });
});

describe('what shows first', () => {
  const seccion = (titulo: string, n: number) => `# ${titulo}\n${Array.from({ length: n }, (_, i) => `Plato ${titulo}${i} $10`).join('\n')}`;

  it('a short menu whole, with nothing more to open', () => {
    const menu = menuDe(seccion('A', RENGLONES_A_LA_VISTA));
    expect(aLaVista(menu)).toEqual({ secciones: menu, hayMas: false });
  });

  it('a long one cut at its lines, and says there is more', () => {
    const { secciones, hayMas } = aLaVista(menuDe([seccion('A', 4), seccion('B', 4), seccion('C', 1)].join('\n')));
    expect(secciones.map((s) => [s.titulo, s.renglones.length])).toEqual([['A', 4], ['B', 2]]);
    expect(hayMas).toBe(true);
  });

  it('never a title with nothing under it because the lines ran out', () => {
    const { secciones, hayMas } = aLaVista(menuDe([seccion('A', 6), seccion('B', 1)].join('\n')));
    expect(secciones.map((s) => s.titulo)).toEqual(['A']);
    expect(hayMas).toBe(true);
  });
});

describe('the day she saved it', () => {
  it('with its year only when it is another year’s', () => {
    expect(actualizadoTexto('2026-01-12', new Date(2026, 11, 31))).toBe('Actualizado el 12 de enero');
    expect(actualizadoTexto('2025-12-01', new Date(2026, 0, 1))).toBe('Actualizado el 1 de diciembre de 2025');
  });
});

describe('the answer', () => {
  it('a menu, none, and one this build cannot read', () => {
    expect(menuFrom({ body: 'Molletes $45', updated_on: '2026-01-12' })).toEqual({ texto: 'Molletes $45', dia: '2026-01-12' });
    expect(menuFrom({ body: null, updated_on: null })).toBeNull();
    for (const roto of [null, undefined, 'x', {}, { body: 'x' }, { body: 'x', updated_on: '12/01/2026' }, { body: 'x', updated_on: '2026-13-01' }, { body: null }]) {
      expect(menuFrom(roto)).toBeUndefined();
    }
  });

  it('`0109` has the function, by that argument', () => {
    const sql = readFileSync(join(ROOT, 'supabase/migrations/0109_a_kitchens_menu.sql'), 'utf8');
    expect(sql).toContain(`create function public.${MENU_OF}(${Object.keys(menuOfArgs('k')).join()} uuid)`);
  });
});

describe('her page', () => {
  const pagina = readFileSync(join(ROOT, 'itacate/src/app/(vecino)/cocina/[id].tsx'), 'utf8');

  it('hands the section only when there is a line to draw — unread, failed or none, no section', () => {
    expect(pagina).toContain('menu={menu.data != null && secciones.length > 0 ? <SeccionMenu');
  });
});
