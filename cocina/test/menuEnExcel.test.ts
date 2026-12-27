import { describe, expect, it } from 'vitest';

import type { Platillo, Platillos } from '@/api/platillos';
import { aplicar } from '@/lib/cambiosDeMenu';
import { cifra, escribirLibro, leerCsv, leerLibro, palabra, type Celda, type Hoja } from '@/lib/libroDeExcel';
import { abrirMenu, hojasDelMenu, leerPrecio, noCabeEnElMenu, revisarMenu, type Archivo, type Respuestas } from '@/lib/menuEnExcel';

const PASTOR: Platillo = {
  id: 'd1', categoria: 'c1', nombre: 'Tacos al pastor', descripcion: 'Con piña', foto: 'k/1.jpg', precio: 1800, dias: [1, 2], desde: 480, hasta: 720,
  activo: true, orden: 0, version: 7, noHay: null, tamanos: [], grupos: ['g1'],
};
const AGUA: Platillo = {
  ...PASTOR, id: 'd2', categoria: 'c2', nombre: 'Agua', descripcion: null, precio: null, version: 3, grupos: [],
  tamanos: [{ id: 's1', nombre: 'Chica', precio: 1550, noHay: null }, { id: 's2', nombre: 'Grande', precio: 2500, noHay: null }],
};
const RARO: Platillo = { ...PASTOR, id: 'd3', categoria: null, nombre: '=1+1 & <Mole> "rojo"', descripcion: '+especial', orden: 5 };
const MENU: Platillos = {
  seOfrecen: true, hoy: '2026-12-27', grupos: [], platillos: [AGUA, RARO, PASTOR],
  categorias: [{ id: 'c1', nombre: 'Tacos', orden: 0, version: 1 }, { id: 'c2', nombre: 'Bebidas', orden: 1, version: 1 }],
};
const AHORA = new Date('2026-12-27T10:00:00Z');
const con = (id: string, parte: Partial<Platillo>): Platillos => ({ ...MENU, platillos: MENU.platillos.map((p) => (p.id === id ? { ...p, ...parte } : p)) });

const [NOMBRE, PRECIO, CLAVE] = [0, 2, 6];
// Rows as they leave: 1 pastor, 2 agua chica, 3 agua grande, 4 the odd one.
type Cambia = (filas: Celda[][]) => Celda[][] | void;
async function archivo(cambia: Cambia = () => {}, { sinSegunda = false, kitchen = 'k1', menu = MENU } = {}): Promise<Archivo> {
  const libro = (await leerLibro(escribirLibro(hojasDelMenu(MENU, 'k1', AHORA)))) as Hoja[];
  const primera = (libro[0] as Hoja).filas.map((f) => [...f]);
  const filas = cambia(primera) ?? primera;
  const abierto = abrirMenu([{ nombre: 'Menú', filas }, ...(sinSegunda ? [] : libro.slice(1))], kitchen, menu);
  if (typeof abierto === 'string') throw new Error(abierto);
  return abierto;
}
const pon = (fila: number, columna: number, celda: Celda): Cambia => (filas) => { (filas[fila] as Celda[])[columna] = celda; };
const revisar = async (cambia?: Cambia, menu = MENU, respuestas: Respuestas = {}, sinSegunda = false) => revisarMenu(await archivo(cambia, { sinSegunda, menu }), menu, respuestas, (c) => `id:${c}`);
const fila = (nombre: string, tamano: string, precio: Celda, parte = '', descripcion = '', vende = '', clave = ''): Celda[] => [palabra(nombre), palabra(tamano), precio, palabra(parte), palabra(descripcion), palabra(vende), palabra(clave)];

describe('the workbook', () => {
  it('comes back as it left: words as words, a formula’s sign too, and prices as numbers', async () => {
    const [hoja, antes] = (await leerLibro(escribirLibro(hojasDelMenu(MENU, 'k1', AHORA)))) as Hoja[];
    expect(hoja?.filas.map((f) => f.map((c) => c.texto))).toEqual([
      ['Platillo', 'Tamaño', 'Precio', 'Parte', 'Descripción', 'Se vende', 'Clave (no la cambies)'],
      ['Tacos al pastor', '', '18.00', 'Tacos', 'Con piña', 'sí', 'd1'],
      ['Agua', 'Chica', '15.50', 'Bebidas', '', 'sí', 'd2/s1'],
      ['Agua', 'Grande', '25.00', 'Bebidas', '', 'sí', 'd2/s2'],
      ['=1+1 & <Mole> "rojo"', '', '18.00', '', '+especial', 'sí', 'd3'],
    ]);
    expect(hoja?.filas[4]?.map((c) => c.numero)).toEqual([false, false, true, false, false, false, false]);
    expect(antes?.filas[0]?.map((c) => c.texto)).toEqual(['wera-cocina-menu', '1', 'k1', AHORA.toISOString()]);
  });

  it('what is not a workbook is not read as one', async () => {
    for (const mal of [new Uint8Array(), new TextEncoder().encode('hola'), new Uint8Array(400)]) expect(await leerLibro(mal)).toBeNull();
    expect(abrirMenu(null, 'k1', MENU)).toBe('ilegible');
  });

  it('a text file, as Excel in Spanish writes it', () => {
    const hoja = leerCsv(new Uint8Array([...'Platillo;Precio\r\n"Agua; \"\"fr'].map((c) => c.charCodeAt(0)).concat([0xed], [...'a\"\"\";85,50\r\n'].map((c) => c.charCodeAt(0)))));
    expect(hoja.filas.slice(0, 2).map((f) => f.map((c) => c.texto))).toEqual([['Platillo', 'Precio'], ['Agua; "fría"', '85,50']]);
  });
});

describe('a price as people write one', () => {
  it.each([
    ['85', [8500]], ['$85.00', [8500]], ['85,50', [8550]], ['$ 85.5 ', [8550]], ['1,250.00', [125000]], ['1.250,50', [125050]], ['85 pesos', [8500]],
    ['1,250', [125000, 125]], ['1.250', [125000, 125]], ['', null], ['0', null], ['-5', null], ['gratis', null], ['85-90', null], ['1,25,3', null], ['100000', null],
  ])('%s', (escrito, leido) => expect(leerPrecio(palabra(escrito as string))).toEqual(leido));
  it('a number is what Excel understood', () => {
    expect([cifra('1250'), cifra('19.499999999999996'), cifra('1.25'), cifra('0')].map(leerPrecio)).toEqual([[125000], [1950], [125], null]);
  });
});

describe('is it her file?', () => {
  it('another kitchen’s stops before anything is compared, with its second sheet or without', async () => {
    await expect(archivo(undefined, { kitchen: 'k2' })).rejects.toThrow('otraCocina');
    const otro = { ...MENU, platillos: [{ ...PASTOR, id: 'z9' }] };
    await expect(archivo(undefined, { sinSegunda: true, menu: otro })).rejects.toThrow('otraCocina');
  });
  it('one from a newer Wera, and one that is no menu', async () => {
    const [una, dos] = hojasDelMenu(MENU, 'k1', AHORA) as readonly Hoja[] as [Hoja, Hoja];
    expect(abrirMenu([una, { ...dos, filas: [['wera-cocina-menu', '2', 'k1'].map(palabra)] }], 'k1', MENU)).toBe('masNuevo');
    expect(abrirMenu([{ nombre: 'x', filas: [[palabra('Nombre'), palabra('Costo')]] }], 'k1', MENU)).toBe('noEsMenu');
  });
});

describe('what changed', () => {
  it('nothing, when she touched nothing; and a price raised on a phone since is not put back', async () => {
    expect(await revisar()).toMatchObject({ cambios: [], platillos: [], porResponder: 0, ausentes: 0 });
    expect(await revisar(undefined, con('d1', { precio: 2200, version: 9 }))).toMatchObject({ cambios: [], platillos: [] });
  });

  it('every column, a renamed dish too, and only what she touched is sent', async () => {
    const r = await revisar((f) => {
      f[1] = fila('Tacos de pastor', '', palabra('$20'), 'Antojitos', '', 'NO', 'd1');
      f[2] = fila('Agua', 'Chiquita', cifra('17'), 'bebidas', '', 'sí', 'd2/s1');
      return f;
    });
    expect(r.cambios).toEqual([
      { platillo: 'd1', tamano: null, campo: 'nombre', de: 'Tacos al pastor', a: 'Tacos de pastor' },
      { platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: 2000 },
      { platillo: 'd1', tamano: null, campo: 'parte', de: 'c1', a: 'id:parte:antojitos' },
      { platillo: 'd1', tamano: null, campo: 'descripcion', de: 'Con piña', a: null },
      { platillo: 'd1', tamano: null, campo: 'activo', de: true, a: false },
      { platillo: 'd2', tamano: 's1', campo: 'tamano', de: 'Chica', a: 'Chiquita' },
      { platillo: 'd2', tamano: 's1', campo: 'precio', de: 1550, a: 1700 },
    ]);
    const { guardado, chocan } = aplicar(r.cambios, MENU, r.nuevos);
    expect(chocan).toEqual([]);
    expect(guardado.categorias).toEqual([{ id: 'id:parte:antojitos', nombre: 'Antojitos', orden: 2 }]);
    expect(guardado.platillos?.[0]).toEqual({ ...PASTOR, nombre: 'Tacos de pastor', precio: 2000, categoria: 'id:parte:antojitos', descripcion: null, activo: false });
  });

  it('a row erased erases nothing, and the order of the rows says nothing', async () => {
    const r = await revisar((f) => [f[0], f[4], f[3], f[2]] as Celda[][]);
    expect(r).toMatchObject({ cambios: [], platillos: [], ausentes: 1 });
  });

  it('a column she took off changes nothing', async () => {
    expect(await revisar((f) => f.map((c) => [c[NOMBRE], c[PRECIO], c[CLAVE]] as Celda[]))).toMatchObject({ cambios: [], platillos: [] });
  });

  it('changed in both places is asked, and only her answer sends it', async () => {
    const hoy = con('d1', { precio: 2200 });
    const sin = await revisar(pon(1, PRECIO, cifra('20')), hoy);
    expect(sin).toMatchObject({ cambios: [], porResponder: 1, platillos: [{ preguntas: [{ clave: 'd1||precio|$22', opciones: ['El del archivo: $20', 'El de Wera: $22'] }] }] });
    expect((await revisar(pon(1, PRECIO, cifra('20')), hoy, { 'd1||precio|$22': 0 })).cambios).toEqual([{ platillo: 'd1', tamano: null, campo: 'precio', de: 2200, a: 2000 }]);
    expect(await revisar(pon(1, PRECIO, cifra('20')), hoy, { 'd1||precio|$22': 1 })).toMatchObject({ cambios: [], porResponder: 0 });
  });

  it('a price in doubt is asked; a big change is marked', async () => {
    const duda = pon(1, PRECIO, palabra('1,250'));
    expect(await revisar(duda)).toMatchObject({ cambios: [], porResponder: 1 });
    expect(await revisar(duda, MENU, { '2|duda': 0 })).toMatchObject({ cambios: [{ a: 125000 }], platillos: [{ lineas: [{ antes: '$18', ahora: '$1,250', grande: true }] }] });
    expect((await revisar(pon(1, PRECIO, cifra('20')))).platillos[0]?.lineas[0]?.grande).toBe(false);
    expect((await revisar(pon(1, PRECIO, cifra('9')))).platillos[0]?.lineas[0]?.grande).toBe(true);
  });

  it('with no second sheet, what differs from her menu now is shown', async () => {
    expect((await revisar(undefined, con('d1', { precio: 2200 }), {}, true)).cambios).toEqual([{ platillo: 'd1', tamano: null, campo: 'precio', de: 2200, a: 1800 }]);
  });

  it('what is wrong is said and left out, and the rest goes', async () => {
    const r = await revisar((f) => {
      f[1] = fila('', '', palabra('gratis'), 'Tacos', 'Con piña', 'quizá', 'd1');
      f[2] = fila('Agua', 'Chica', cifra('16'), 'Postres', '', 'sí', 'd2/s1');
      f[3] = fila('Agua', 'Grande', cifra('26'), 'Cenas', '', 'sí', 'd2/s2');
      return f;
    });
    expect(r.platillos.map((p) => p.problemas.length)).toEqual([3, 1]);
    expect(r.cambios.map((c) => [c.tamano, c.a])).toEqual([['s1', 1600], ['s2', 2600]]);
    expect(r.nuevos.categorias).toEqual([]);
  });
});

describe('which row is which dish', () => {
  it('a new one, with sizes or without, goes last with what it says', async () => {
    const r = await revisar((f) => [...f, fila('Flan', '', palabra('35'), 'Postres', 'Napolitano'), fila('Café', 'Chico', cifra('20'), 'bebidas'), fila('Café', 'Grande', cifra('30'))]);
    expect(r.nuevos.platillos).toMatchObject([
      { nombre: 'Flan', precio: 3500, categoria: 'id:parte:postres', descripcion: 'Napolitano', activo: true, orden: 6, tamanos: [] },
      { nombre: 'Café', precio: null, categoria: 'c2', orden: 7, tamanos: [{ nombre: 'Chico', precio: 2000 }, { nombre: 'Grande', precio: 3000 }] },
    ]);
    expect(r.nuevos.platillos.every((p) => !('version' in p))).toBe(true);
    expect(r.platillos.map((p) => p.nuevo)).toEqual([true, true]);
    expect(r.platillos[0]?.lineas.map((l) => l.ahora)).toEqual(['$35', 'Postres', 'Napolitano']);
    expect(noCabeEnElMenu(r, MENU)).toBe(false);
  });

  it('a copied row is the new one, whichever comes first', async () => {
    for (const orden of [(f: Celda[][]) => [...f, fila('Tacos de suadero', '', cifra('22'), 'Tacos', '', 'sí', 'd1')], (f: Celda[][]) => [f[0] as Celda[], fila('Tacos de suadero', '', cifra('22'), 'Tacos', '', 'sí', 'd1'), ...f.slice(1)]]) {
      expect(await revisar(orden)).toMatchObject({ cambios: [], nuevos: { platillos: [{ nombre: 'Tacos de suadero', precio: 2200 }] } });
    }
    const dos = await revisar((f) => [...f, f[1] as Celda[]]);
    expect(dos).toMatchObject({ cambios: [], nuevos: { platillos: [] }, platillos: [{ problemas: ['Está dos veces en el archivo.'] }] });
  });

  it('with no key, the one of that name, and what the row leaves empty is not taken off; a size she does not have is not guessed', async () => {
    const sinClave: Cambia = (f) => { f[1] = fila('tacos al PASTOR', '', cifra('21')); };
    expect((await revisar(sinClave, MENU, {}, true)).cambios).toEqual([{ platillo: 'd1', tamano: null, campo: 'precio', de: 1800, a: 2100 }]);
    expect(await revisar((f) => [...f, fila('Agua', 'Jarra', cifra('80'))])).toMatchObject({ nuevos: { platillos: [] }, platillos: [{ problemas: [expect.stringContaining('otro tamaño')] }] });
  });

  it('⚠️ with no key, an accent makes no second dish, a ñ does, and two told apart by an accent alone are not guessed', async () => {
    const menu: Platillos = { ...MENU, platillos: [...MENU.platillos, { ...PASTOR, id: 'd4', nombre: 'Atún' }, { ...PASTOR, id: 'd5', nombre: 'Caña' }, { ...PASTOR, id: 'd6', nombre: 'Papa' }, { ...PASTOR, id: 'd7', nombre: 'Papá' }] };
    const r = await revisar((f) => [f[0] as Celda[], fila('atun', '', cifra('21')), fila('Cana', '', cifra('22')), fila('PAPÁ', '', cifra('23')), fila('Pápa', '', cifra('24')), fila('Mole', '', cifra('25'), 'BEBIDÁS')], menu, {}, true);
    expect(r.cambios.map((c) => [c.platillo, c.a])).toEqual([['d4', 2100], ['d7', 2300]]);
    expect(r.nuevos.platillos.map((p) => p.nombre)).toEqual(['Cana', 'Mole']);
    expect(r.nuevos.categorias).toEqual([]);
    expect(r.platillos.filter((p) => p.problemas.length > 0).map((p) => p.nombre)).toEqual(['Pápa']);
  });

  it('a key that is no longer in her menu is said, never made again', async () => {
    const r = await revisar(undefined, { ...MENU, platillos: [PASTOR, RARO] });
    expect(r).toMatchObject({ cambios: [], nuevos: { platillos: [] } });
    expect(r.platillos.map((p) => p.problemas.length)).toEqual([1, 1]);
  });
});
