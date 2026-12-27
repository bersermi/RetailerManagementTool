import { describe, expect, it } from 'vitest';

import { platillosPropuestos, porRevisar } from '@/lib/propuestaDeMenu';

const uno = (linea: string) => {
  const [categoria] = platillosPropuestos(linea);
  return categoria.platillos[0];
};

describe('a menu read into dishes', () => {
  it('reads a fonda’s, with its choices apart', () => {
    const [comida, bebidas] = platillosPropuestos(
      '# Comida\nComida corrida - sopa, arroz, guisado y agua $85\nGuisados: mole, milanesa y rajas\nChiles rellenos\n# Bebidas\nAgua del día vaso $18 / litro $35',
    );
    expect(comida.titulo).toBe('Comida');
    expect(comida.platillos.map((p) => [p.nombre, p.precio, p.duda])).toEqual([
      ['Comida corrida', 8500, null],
      ['Chiles rellenos', null, 'sinPrecio'],
    ]);
    expect(comida.platillos[0].opciones).toEqual([]);
    expect(comida.grupos).toEqual([{ titulo: 'Guisados', opciones: ['mole', 'milanesa', 'rajas'], duda: null }]);
    expect(bebidas.platillos[0]).toMatchObject({ nombre: 'Agua del día', precio: null, duda: null });
    expect(bebidas.platillos[0].tamanos).toEqual([
      { nombre: 'Vaso', precio: 1800 },
      { nombre: 'Litro', precio: 3500 },
    ]);
  });

  it('reads a taquería’s, sent on WhatsApp with capitals and bullets', () => {
    const propuesta = platillosPropuestos('*TACOS*\n• Pastor $18\n• Suadero $20\n\nBEBIDAS:\n• Refresco $25');
    expect(propuesta.map((c) => [c.titulo, c.platillos.map((p) => p.nombre)])).toEqual([
      ['TACOS', ['Pastor', 'Suadero']],
      ['BEBIDAS', ['Refresco']],
    ]);
  });

  it('keeps a menu written all in capitals as dishes', () => {
    const [todo] = platillosPropuestos('MOLLETES $45\nCHILAQUILES\nSOPES $50');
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
    for (const linea of ['Mole $80 $95', 'Mole pierna $80 pechuga $95', 'Mole chico $80 chico $95', 'Mole chico $80 grande $95 con todo', 'Mole chico $80 grande 95', 'Barbacoa 2 kilo $600 medio kilo $170', 'Pollo 1 1/2 kilo $200 kilo $150', 'Refresco de 1.5 litro $35 vaso $15', 'Carne 2 y medio kilo $300 kilo $150', 'Barbacoa dos kilo $600 medio kilo $170']) {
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

  it('does not take a day, a way to take it or doing without for one', () => {
    for (const linea of ['Pozole - sábados o domingos $90', 'Café - para tomar aquí o llevar $20', 'Torta - con jamón o sin jamón $60']) {
      expect(uno(linea).opciones).toEqual([]);
    }
  });

  it('asks whether a list is what the dish brings', () => {
    const [{ grupos }] = platillosPropuestos('Comida corrida: sopa, arroz, guisado y agua\nSalsas: verde y roja\nTamaño del corte: delgado o grueso');
    expect(grupos.map((g) => g.duda)).toEqual(['pareceLoQueTrae', null, null]);
  });

  it('takes the lines under Elige for its choices, and stops at what is not one', () => {
    const [{ titulo, grupos, platillos }] = platillosPropuestos('# Comida\nCorrida $85\nElige tu guisado:\nMole\nRajas\nIncluye agua, tortillas y postre\nFlan $30');
    expect(titulo).toBe('Comida');
    expect(grupos).toEqual([{ titulo: 'Elige tu guisado', opciones: ['Mole', 'Rajas'], duda: null }]);
    expect(platillos.map((p) => [p.nombre, p.duda])).toEqual([
      ['Corrida', null],
      ['Incluye agua, tortillas y postre', 'pareceAviso'],
      ['Flan', null],
    ]);
  });
});

describe('what is not a dish', () => {
  it('asks about her hours, her charges and how she is paid', () => {
    for (const linea of ['Horario: lunes, martes y viernes', 'Incluye: sopa, arroz y agua', 'Métodos de pago: efectivo o transferencia', 'Días: lunes, martes y jueves', 'Abierto: sábado y domingo', 'Ubicados: Roma, Condesa y Doctores', 'Envío $20', 'Pedido mínimo $100', 'Lunes a viernes $85', 'Pide al 55 1234 5678']) {
      expect(platillosPropuestos(linea)[0]).toMatchObject({ grupos: [], platillos: [{ duda: 'pareceAviso' }] });
    }
  });

  it('asks about a size written on its own line', () => {
    const [{ platillos }] = platillosPropuestos('Agua del día\nVaso $18\nJarra $60');
    expect(platillos.map((p) => p.duda)).toEqual(['sinPrecio', 'pareceTamano', 'pareceTamano']);
  });

  it('keeps an extra apart, with what it adds', () => {
    expect(platillosPropuestos('Con huevo + $15')[0]).toEqual({ titulo: null, platillos: [], grupos: [], extras: [{ nombre: 'Con huevo', precio: 1500 }] });
  });
});

it('keeps the price or the list a section’s line carries', () => {
  expect(platillosPropuestos('# Comida corrida $85')[0]).toMatchObject({ titulo: 'Comida corrida', platillos: [{ precio: 8500, duda: null }] });
  expect(platillosPropuestos('# Tacos $18 c/u')[0]).toMatchObject({ titulo: 'Tacos', platillos: [{ nombre: 'Tacos', precio: 1800 }] });
  expect(platillosPropuestos('# Guisados: mole, rajas, bistec')[0]).toMatchObject({ titulo: 'Guisados', grupos: [{ opciones: ['mole', 'rajas', 'bistec'] }] });
});

it('reads a price each, and never one of a deal', () => {
  expect(uno('Pastor $18 c/u')).toMatchObject({ nombre: 'Pastor', precio: 1800, duda: null });
  expect(uno('Tacos 3 x $50 c/u').precio).toBeNull();
});

it('loses no line, and asks her about a price it did not read', () => {
  const lineas = ['Tacos 3 por $50', 'Refresco 600', 'Desde $80 el paquete', 'Pan dulce', 'Café $20', 'Salsas: verde o roja'];
  const [todo] = platillosPropuestos(lineas.join('\n'));
  expect(todo.platillos.length + todo.grupos.length).toBe(lineas.length);
  expect(porRevisar([todo])).toBe(4);
  expect(platillosPropuestos(' \n ')).toEqual([]);
});
