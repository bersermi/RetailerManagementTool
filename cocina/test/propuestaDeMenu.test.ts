import { describe, expect, it } from 'vitest';

import { porRevisar, propuestaDe } from '@/lib/propuestaDeMenu';

const uno = (linea: string) => {
  const [categoria] = propuestaDe(linea);
  return categoria.platillos[0];
};

describe('a menu read into dishes', () => {
  it('reads a fonda’s, with its choices apart', () => {
    const [comida, bebidas] = propuestaDe(
      '# Comida\nComida corrida - sopa, arroz, guisado y agua $85\nGuisados: mole, milanesa y rajas\nChiles rellenos\n# Bebidas\nAgua del día vaso $18 / litro $35',
    );
    expect(comida.titulo).toBe('Comida');
    expect(comida.platillos.map((p) => [p.nombre, p.precio, p.duda])).toEqual([
      ['Comida corrida', 8500, null],
      ['Chiles rellenos', null, 'sinPrecio'],
    ]);
    expect(comida.platillos[0].opciones).toEqual([]);
    expect(comida.grupos).toEqual([{ titulo: 'Guisados', opciones: ['mole', 'milanesa', 'rajas'] }]);
    expect(bebidas.platillos[0]).toMatchObject({ nombre: 'Agua del día', precio: null, duda: null });
    expect(bebidas.platillos[0].tamanos).toEqual([
      { nombre: 'Vaso', precio: 1800 },
      { nombre: 'Litro', precio: 3500 },
    ]);
  });

  it('reads a taquería’s, sent on WhatsApp with capitals and bullets', () => {
    const propuesta = propuestaDe('*TACOS*\n• Pastor $18\n• Suadero $20\n\nBEBIDAS:\n• Refresco $25');
    expect(propuesta.map((c) => [c.titulo, c.platillos.map((p) => p.nombre)])).toEqual([
      ['TACOS', ['Pastor', 'Suadero']],
      ['BEBIDAS', ['Refresco']],
    ]);
  });

  it('keeps a menu written all in capitals as dishes', () => {
    const [todo] = propuestaDe('MOLLETES $45\nCHILAQUILES\nSOPES $50');
    expect(todo.platillos.map((p) => p.nombre)).toEqual(['MOLLETES', 'CHILAQUILES', 'SOPES']);
  });
});

describe('sizes', () => {
  it('needs a size it knows before every amount', () => {
    expect(uno('Pozole chico $70, grande $95').tamanos.map((t) => t.nombre)).toEqual(['Chico', 'Grande']);
    expect(uno('Pozole - rojo o verde media orden $50 orden $90')).toMatchObject({ nombre: 'Pozole', descripcion: 'rojo o verde', opciones: ['rojo', 'verde'] });
    expect(uno('Barbacoa kilo $1,200.50 1/2 kilo $600').tamanos).toEqual([
      { nombre: 'Kilo', precio: 120050 },
      { nombre: '1/2 kilo', precio: 60000 },
    ]);
  });

  it('never picks one of two amounts it cannot name', () => {
    for (const linea of ['Mole $80 $95', 'Mole pierna $80 pechuga $95', 'Mole chico $80 chico $95', 'Mole chico $80 grande $95 con todo', 'Mole chico $80 grande 95']) {
      expect(uno(linea)).toMatchObject({ nombre: linea, precio: null, tamanos: [], duda: 'precioNoClaro' });
    }
  });
});

describe('choices', () => {
  it('reads the ones a description says plainly', () => {
    expect(uno('Chilaquiles - verdes o rojos, con huevo $75').opciones).toEqual(['verdes', 'rojos']);
    expect(uno('Torta - res, pollo o cerdo $60').opciones).toEqual(['res', 'pollo', 'cerdo']);
    expect(uno('Milanesa - con papas o ensalada $90').opciones).toEqual(['papas', 'ensalada']);
  });

  it('leaves the rest in her words', () => {
    for (const linea of ['Corrida - sopa, arroz, pollo o res $85', 'Corrida - mole y arroz o milanesa $85', 'Tacos - con todo $60']) {
      expect(uno(linea).opciones).toEqual([]);
    }
  });

  it('does not take her hours or what a dish includes for choices', () => {
    for (const linea of ['Horario: lunes, martes y viernes', 'Incluye: sopa, arroz y agua']) {
      expect(propuestaDe(linea)[0].grupos).toEqual([]);
    }
  });
});

it('loses no line, and asks her about a price it did not read', () => {
  const lineas = ['Tacos 3 por $50', 'Refresco 600', 'Desde $80 el paquete', 'Pan dulce', 'Café $20', 'Salsas: verde o roja'];
  const [todo] = propuestaDe(lineas.join('\n'));
  expect(todo.platillos.length + todo.grupos.length).toBe(lineas.length);
  expect(porRevisar([todo])).toBe(4);
  expect(propuestaDe(' \n ')).toEqual([]);
});
