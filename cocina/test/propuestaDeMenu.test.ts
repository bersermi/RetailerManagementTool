import { readFileSync } from 'node:fs';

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
    for (const linea of ['Mole $80 $95', 'Mole pierna $80 pechuga $95', 'Mole chico $80 chico $95', 'Mole chico $80 grande $95 con todo', 'Mole chico $80 grande 95', 'Barbacoa 2 kilo $600 medio kilo $170', 'Pollo 1 1/2 kilo $200 kilo $150', 'Refresco de 1.5 litro $35 vaso $15', 'Carne 2 y medio kilo $300 kilo $150', 'Barbacoa dos kilo $600 medio kilo $170', 'Barbacoa diez kilo $3000 kilo $320']) {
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

describe('⚠️ asked, never guessed', () => {
  it('a number with no `$` is a question, not a price', () => {
    expect(uno('Pastor 18')).toMatchObject({ nombre: 'Pastor 18', precio: null, duda: 'precioNoClaro', pregunta: { nombre: 'Pastor', precio: 1800 } });
    expect(uno('Suadero.... 20').pregunta).toEqual({ nombre: 'Suadero', precio: 2000 });
    for (const linea of ['Combo 2', 'Paquete 12', 'Tacos 5 x 100', 'Refresco 600 ml 25', 'Desde 80', 'Orden de 5', 'Hecho en 2026', 'Mole $80 $95', 'Mole $80']) expect(uno(linea).pregunta).toBeNull();
  });

  it('what may add to another dish: a plus, *Con…*, or a line under Extras', () => {
    expect(uno('+ Aguacate $15')).toMatchObject({ nombre: 'Aguacate', precio: 1500, duda: 'pareceExtra' });
    expect(uno('Con huevo $15')).toMatchObject({ precio: 1500, duda: 'pareceExtra' });
    expect(uno('Consomé $15').duda).toBeNull();
    const [extras] = platillosPropuestos('# Extras\nQueso $10\nPiña');
    expect(extras.platillos.map((p) => p.duda)).toEqual(['pareceExtra', 'sinPrecio']);
    expect(platillosPropuestos('+ $15 con queso')[0]).toMatchObject({ platillos: [], extras: [{ nombre: 'con queso', precio: 1500 }] });
  });

  it('a price alone, and a greeting with its marks', () => {
    for (const linea of ['Precio: $85', 'Total $85', '¡Gracias! 🙏', '📍 Ubicados en la Roma']) expect(uno(linea).duda).toBe('pareceAviso');
  });

  it('an empty line ends her list of choices', () => {
    const [{ grupos, platillos }] = platillosPropuestos('Guisados:\n\nMole\nRajas\n\nPostre del día\nPan dulce\nGelatina $20');
    expect(grupos).toEqual([{ titulo: 'Guisados', opciones: ['Mole', 'Rajas'], duda: null }]);
    expect(platillos.map((p) => [p.nombre, p.duda])).toEqual([['Postre del día', 'sinPrecio'], ['Pan dulce', 'sinPrecio'], ['Gelatina', null]]);
  });
});

it('a dish’s name does not end in the *de* of its size', () => {
  expect(uno('Agua de 1 litro $20 vaso $10')).toMatchObject({ nombre: 'Agua', tamanos: [{ nombre: '1 litro' }, { nombre: 'Vaso' }] });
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

// ----------------------------------------------------------------------------
// Whole menus, invented, written the way kitchens send them on WhatsApp (`test/menus/`).
// ----------------------------------------------------------------------------
const escrito = (menu: string) => readFileSync(new URL(`./menus/${menu}.txt`, import.meta.url), 'utf8');
/** Each category in a line per thing: what she would be shown. */
const visto = (menu: string) =>
  platillosPropuestos(escrito(menu)).map((c) => [
    c.titulo,
    ...c.platillos.map((p) => [p.nombre, p.tamanos.length > 0 ? p.tamanos.map((t) => `${t.nombre} ${t.precio / 100}`).join(', ') : p.precio === null ? '¿?' : p.precio / 100, ...(p.duda === null ? [] : [p.duda])].join(' | ')),
    ...c.grupos.map((g) => `${g.titulo}: ${g.opciones.join(', ')}`),
    ...c.extras.map((e) => `+ ${e.nombre} ${e.precio / 100}`),
  ]);

describe('whole menus', () => {
  it('a fonda’s', () => expect(visto('fonda')).toMatchInlineSnapshot(`
    [
      [
        "FONDA DOÑA MARI 🍳",
        "Buenos días vecinos!! | ¿? | pareceAviso",
      ],
      [
        "DESAYUNOS",
        "Chilaquiles | 75",
        "Huevos al gusto (con frijoles y tortillas) | 65",
        "Molletes | 45",
        "Hot cakes 3 pzas | 50",
        "Café de olla | Chico 20, Grande 30",
        "+ Con chorizo 10",
      ],
      [
        "ANTOJITOS",
        "Quesadillas | 25",
        "Sopes 3 por $60 | ¿? | precioNoClaro",
        "Pambazo 45 | ¿? | precioNoClaro",
        "Enchiladas suizas desde $85 | ¿? | precioNoClaro",
      ],
      [
        "BEBIDAS",
        "Agua del día | ¿? | sinPrecio",
        "Vaso | 18 | pareceTamano",
        "Jarra | 60 | pareceTamano",
        "Refresco 600 ml | 25",
        "Jugo de naranja $30 medio litro $55 litro | ¿? | precioNoClaro",
        "Servicio a domicilio al 55 1234 5678 | ¿? | pareceAviso",
        "Horario 8 am a 5 pm | ¿? | pareceAviso",
        "¡Gracias! 🙏 | ¿? | pareceAviso",
      ],
    ]
  `));
  it('a taquería’s', () => expect(visto('taqueria')).toMatchInlineSnapshot(`
    [
      [
        "TAQUERÍA EL GÜERO",
      ],
      [
        "TACOS 🌮",
        "Pastor | 18",
        "Suadero | 18",
        "Bistec | 22",
        "Campechano | 24",
        "Orden de 5 tacos | 85",
        "+ Con queso 8",
      ],
      [
        "GRINGAS",
        "Chica | 45 | pareceTamano",
        "Grande | 70 | pareceTamano",
        "VOLCANES | 30",
        "Pastor | ¿? | sinPrecio",
        "Suadero | ¿? | sinPrecio",
        "Bistec | ¿? | sinPrecio",
      ],
      [
        "ALAMBRES",
        "Alambre de res | Medio kilo 180, Kilo 340",
        "Carne al pastor $320 el kilo | ¿? | precioNoClaro",
        "Salsas: verde, roja, habanero, aguacate",
      ],
      [
        "EXTRAS",
        "Queso | 10 | pareceExtra",
        "Piña | ¿? | sinPrecio",
        "Guacamole | 25 | pareceExtra",
        "Refrescos | 25 | pareceExtra",
        "Aguas frescas chica/grande $20/$35 | ¿? | precioNoClaro",
        "Pedidos por WhatsApp | ¿? | pareceAviso",
        "Aceptamos transferencia | ¿? | pareceAviso",
      ],
    ]
  `));
  it('a cocina económica’s', () => expect(visto('cocina-economica')).toMatchInlineSnapshot(`
    [
      [
        "Comida corrida",
        "Comida corrida | 85",
        "Incluye agua, tortillas y postre | ¿? | pareceAviso",
        "Primer tiempo: sopa de fideo, consomé",
        "Segundo tiempo: arroz, espagueti",
        "Elige tu guisado: Mole con pollo, Bistec en pasilla",
        "+ Chiles rellenos 15",
      ],
      [
        "Por separado",
        "Guisado solo | 60",
        "1/2 litro de guisado | 110",
        "Sopa del día | 35",
        "Arroz con huevo | 30",
      ],
      [
        "Paquetes",
        "Paquete 1 | 160",
        "Paquete familiar: 4 comidas, tortillas y agua | 320",
        "Comida para llevar $90 (incluye desechables) | ¿? | precioNoClaro",
        "Lunes: pozole | ¿? | pareceAviso",
        "Viernes: pescado empanizado | ¿? | pareceAviso",
      ],
    ]
  `));

  it('⚠️ their lines in any order: no word is lost, and no amount appears that she did not write', () => {
    const lineas = ['fonda', 'taqueria', 'cocina-economica', 'raros'].flatMap((menu) => escrito(menu).split('\n'));
    let semilla = 7;
    const azar = (hasta: number) => {
      semilla = (semilla * 1103515245 + 12345) % 2147483648;
      return semilla % hasta;
    };
    for (let vuelta = 0; vuelta < 2000; vuelta += 1) {
      const suyas = Array.from({ length: 1 + azar(6) }, () => lineas[azar(lineas.length)]);
      const propuesta = platillosPropuestos(suyas.join('\n'));
      const montos = new Set((suyas.join(' ').match(/\d[\d,]*(?:\.\d+)?/g) ?? []).map((monto) => Math.round(Number(monto.replace(/,/g, '')) * 100)));
      const precios = propuesta.flatMap((c) => [...c.platillos.flatMap((p) => [p.precio, ...p.tamanos.map((t) => t.precio)]), ...c.extras.map((e) => e.precio)]);
      for (const precio of precios) if (precio !== null) expect(montos.has(precio), `${precio} en ${suyas.join(' / ')}`).toBe(true);
      const todo = JSON.stringify(propuesta).toLocaleLowerCase('es-MX');
      // *c/u*, *cada una* and *pesos* say how the price is read, and *Extra:* that it is one.
      const palabras = (suyas.join(' ').toLocaleLowerCase('es-MX').match(/\p{L}{3,}/gu) ?? []).filter((una) => !['cada', 'una', 'uno', 'pesos', 'extra'].includes(una));
      for (const palabra of palabras) expect(todo.includes(palabra), `${palabra} en ${suyas.join(' / ')}`).toBe(true);
    }
  });
});
