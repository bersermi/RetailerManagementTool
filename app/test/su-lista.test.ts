import { deflateRawSync } from 'node:zlib';

import { describe, expect, it } from 'vitest';

import type { CatalogEntry } from '@/api/catalog';
import { altasDe, leerLista, precioEscrito, verLista } from '@/api/suLista';
import { textoDeCsv, textoDeExcel } from '@/lib/hojaDeCalculo';

const FACTORES = { kg: '1000.000000', pza: '1.000000', manojo: '1.000000', '500g': '500.000000', l: '1000.000000' };
const BASES = { kg: 'g', pza: 'pza', manojo: 'pza', '500g': 'g', l: 'ml' };
const suyo = (name: string, centavos: number | null, priceUnit = 'kg') => ({ id: `id-${name}`, name, centavos, priceUnit }) as CatalogEntry;
const plano = (texto: string) => leerLista(texto).map((r) => [r.nombre, r.precio, r.unidad]);

describe('the price as she writes it', () => {
  it('reads thousands, decimals with a comma and the peso sign', () => {
    expect(['$1,250.00', '19,50', '$ 24', '7', '1,250'].map(precioEscrito)).toEqual(['1250.00', '19.50', '24', '7', '1250']);
  });
  it('never takes a bar code, a word or a negative for a price', () => {
    expect(['7501055300013', 'gratis', '-5', '1.2.3', ''].map(precioEscrito)).toEqual([null, null, null, null, null]);
  });
});

describe('lines written by hand', () => {
  it('takes the last number for the price and the word after it for the unit', () => {
    expect(plano('Tortilla de maíz 24 kg\nCarbón 3 kg 65 pza\nCilantro $8/manojo\nServilletas - $18\nQueso a 140 por kilo')).toEqual([
      ['Tortilla de maíz', '24', 'kg'],
      ['Carbón 3 kg', '65', 'pza'],
      ['Cilantro', '8', 'manojo'],
      ['Servilletas', '18', null],
      ['Queso', '140', 'kg'],
    ]);
  });
  it('keeps the whole line when there is no price in it', () => {
    expect(plano('Masa\nJabón Zote 400 g')).toEqual([
      ['Masa', null, null],
      ['Jabón Zote 400 g', null, null],
    ]);
  });
});

describe('columns', () => {
  it('reads what Excel pastes', () => {
    expect(plano('Crema\t96\tkg\nRefresco 600\t$19.50\nMasa\t')).toEqual([
      ['Crema', '96', 'kg'],
      ['Refresco 600', '19.50', null],
      ['Masa', null, null],
    ]);
  });
  it('steps over a code, and a title above the names of the columns', () => {
    expect(plano('7501055300013\tCoca 600\t19')).toEqual([['Coca 600', '19', null]]);
    const [uno] = leerLista('Lista de diciembre\t\t\t\t\nCódigo\tDescripción\tPrecio compra\tPrecio venta\tCategoría\n1\tCoca 600\t14\t19\tRefrescos');
    expect(uno).toEqual({ nombre: 'Coca 600', precio: '19', unidad: null, pasillo: 'Refrescos' });
  });
  it('reads a CSV with its quotes, by comma and by semicolon', () => {
    expect(plano('Producto,Precio\n"Chiles, lata","1,250.00"')).toEqual([['Chiles, lata', '1250.00', null]]);
    expect(plano('Coca;19,50;pza\nPan;8;pza')).toEqual([['Coca', '19.50', 'pza'], ['Pan', '8', 'pza']]);
  });
});

describe('each line against the shop', () => {
  const suyos = [suyo('Aguacate', 4500), suyo('Pan', 800, 'pza'), suyo('Sal', null, 'pza')];
  const ver = (texto: string) => verLista(leerLista(texto), suyos, ['Chicle'], FACTORES, 'pza').map((v) => [v.nombre, v.estado, v.unidad]);
  it('says what each one is', () => {
    expect(ver('aguacate\t50\nPan\t8\nSal\t12\nPan \t9\nCoca\t19\nChicle\t2\nMasa\nCrema\tgratis\nAGUACATE\t30\tpza')).toEqual([
      ['aguacate', 'cambia', 'kg'],
      ['Pan', 'igual', 'pza'],
      ['Sal', 'cambia', 'pza'],
      ['Pan', 'repetido', 'pza'],
      ['Coca', 'nuevo', 'pza'],
      ['Chicle', 'retirado', 'pza'],
      ['Masa', 'sinPrecio', 'pza'],
      ['Crema', 'sinPrecio', 'pza'],
      ['AGUACATE', 'repetido', 'pza'],
    ]);
    expect(ver('Aguacate\t30\tpza')).toEqual([['Aguacate', 'otraUnidad', 'pza']]);
    expect(ver('Producto\tPrecio\nCrema\tgratis')).toEqual([['Crema', 'ilegible', 'pza']]);
  });
  it('makes rows only of the new ones, and one aisle for two of the same', () => {
    let n = 0;
    const vistos = verLista(leerLista('Producto\tPrecio\tCategoría\nCoca\t19\tRefrescos\nFanta\t18\trefrescos\nPan\t9\tPan\nVela\t5\tVelas'), suyos, [], FACTORES, 'pza');
    const altas = altasDe(vistos, 'w', [{ id: 'velas', name: 'VELAS' }], FACTORES, BASES, '2026-12-27', () => `n${(n += 1)}`);
    expect(altas.familias.map((f) => f.name)).toEqual(['Refrescos']);
    expect(altas.productos.map((p) => [p.name, p.family_id === altas.familias[0].id])).toEqual([['Coca', true], ['Fanta', true], ['Vela', false]]);
    expect(altas.productos[2].family_id).toBe('velas');
    expect(altas.precios.map((p) => [p.variant_id, p.price_per_base])).toEqual(altas.productos.map((p, i) => [p.id, ['19.000000', '18.000000', '5.000000'][i]]));
  });
  it('⚠️ an accent makes no second product: it is the one she has, and a letter that is not an accent still tells two apart', () => {
    const ella = [suyo('Aguayón', 20000), suyo('Caña', 1500), suyo('Plátano', null), suyo('Güera', 900)];
    const mira = (texto: string) => verLista(leerLista(texto), ella, ['Café'], FACTORES, 'pza').map((v) => [v.estado, v.entry?.name ?? null]);
    expect(mira('Aguayon 210 kg\nAGUAYÓN 210 kg\nCana 15 kg\nguera 9 kg\ncafe 90 kg\nplatano 20 kg')).toEqual([
      ['cambia', 'Aguayón'], ['repetido', 'Aguayón'], ['nuevo', null], ['igual', 'Güera'], ['retirado', null], ['cambia', 'Plátano'],
    ]);
    // The accent as a letter of its own, as a Mac copies it: the same name, and saved whole.
    expect(verLista(leerLista('Aguayo\u0301n 200 kg\nLimo\u0301n 30 kg'), ella, [], FACTORES, 'pza').map((v) => [v.nombre, v.estado])).toEqual([['Aguayón', 'igual'], ['Limón', 'nuevo']]);
    // Neither is hers yet: two spellings of one new product are one.
    expect(mira('Limon 30 kg\nLimón 30 kg').map(([estado]) => estado)).toEqual(['nuevo', 'repetido']);
  });

  it('two of hers told apart by an accent alone are asked about, unless the line is written just as one', () => {
    const papas = [suyo('Papa', 3000), suyo('Papá', 5000)];
    const mira = (texto: string, elegidos = {}) => verLista(leerLista(texto), papas, [], FACTORES, 'pza', elegidos).map((v) => [v.estado, v.entry?.name ?? null, v.entre.length]);
    expect(mira('papá 51 kg\nPAPA 31 kg')).toEqual([['cambia', 'Papá', 0], ['cambia', 'Papa', 0]]);
    expect(mira('Pápa 31 kg')).toEqual([['dudoso', null, 2]]);
    expect(mira('Pápa 31 kg', { papa: 'id-Papa' })).toEqual([['cambia', 'Papa', 2]]);
  });

  it('nor a second aisle', () => {
    const altas = (pasillo: string) =>
      altasDe(verLista(leerLista(`Producto\tPrecio\tCategoría\nCrema\t9\t${pasillo}\nQueso\t9\t${pasillo}`), [], [], FACTORES, 'pza'), 'w', [{ id: 'f1', name: 'Lácteos' }], FACTORES, BASES, 'd', () => 'x');
    expect(altas('Lacteos').familias).toEqual([]);
    expect(altas('Lacteos').productos.map((uno) => uno.family_id)).toEqual(['f1', 'f1']);
    expect(altas('Panadería').familias).toHaveLength(1);
  });

  it('a product sold by the kilo is based on grams, as the form does it', () => {
    const altas = altasDe(verLista(leerLista('Crema 96 kg'), [], [], FACTORES, 'pza'), 'w', [], FACTORES, BASES, 'd', () => 'x');
    expect(altas.productos[0]).toMatchObject({ base_unit_code: 'g', sell_unit_code: 'kg', price_unit_code: 'kg' });
    expect(altas.precios[0].price_per_base).toBe('0.096000');
  });
});

/** A workbook as a zip, deflated or stored. */
function zip(archivos: Readonly<Record<string, string>>): Uint8Array {
  const locales: Buffer[] = [];
  const centrales: Buffer[] = [];
  let at = 0;
  for (const [nombre, xml] of Object.entries(archivos)) {
    const datos = deflateRawSync(Buffer.from(xml));
    const key = Buffer.from(nombre);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(key.length, 26);
    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(8, 10);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(xml.length, 24);
    central.writeUInt16LE(key.length, 28);
    central.writeUInt32LE(at, 42);
    locales.push(local, key, datos);
    centrales.push(central, key);
    at += 30 + key.length + datos.length;
  }
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(Object.keys(archivos).length, 10);
  fin.writeUInt32LE(at, 16);
  return new Uint8Array(Buffer.concat([...locales, ...centrales, fin]));
}

describe('a file', () => {
  it('reads the first sheet of a workbook, with its gaps and its long decimals', async () => {
    const libro = zip({
      'xl/workbook.xml': '<workbook><sheets><sheet name="Hoja" sheetId="1" r:id="rId7"/></sheets></workbook>',
      'xl/_rels/workbook.xml.rels': '<Relationships><Relationship Id="rId1" Target="worksheets/sheet1.xml"/><Relationship Id="rId7" Target="worksheets/sheet2.xml"/></Relationships>',
      'xl/worksheets/sheet1.xml': '<sheetData><row><c><v>1</v></c></row></sheetData>',
      'xl/worksheets/sheet2.xml':
        '<sheetData><row r="1"><c r="A1" t="s"><v>0</v></c><c r="C1" s="2"><v>19.499999999999996</v></c></row><row r="2"/><row r="3"><c r="A3" t="inlineStr"><is><t>Pan</t></is></c><c r="B3"/><c r="C3"><v>8</v></c></row></sheetData>',
      'xl/sharedStrings.xml': '<sst><si><r><t xml:space="preserve">Chiles </t></r><r><t>&amp; más</t></r></si></sst>',
    });
    expect(await textoDeExcel(libro)).toBe('Chiles & más\t\t19.50\nPan\t\t8');
  });
  it('answers nothing for what is not one', async () => {
    expect(await textoDeExcel(new Uint8Array([0x50, 0x4b, 3, 4]))).toBeNull();
    expect(await textoDeExcel(new TextEncoder().encode('Pan\t8'.repeat(30)))).toBeNull();
  });
  it('reads the old Windows letters of a CSV', () => {
    expect(textoDeCsv(new Uint8Array([0x50, 0x69, 0xf1, 0x61]))).toBe('Pi\u00f1a');
  });
});
