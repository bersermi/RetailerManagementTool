// ============================================================================
// AN EXCEL WORKBOOK, WRITTEN AND READ, WITH NO LIBRARY. An `.xlsx` is a zip of XML; her menu needs words and numbers in cells.
// The reading is Wera Tienda's (`app/src/lib/hojaDeCalculo.ts`), sheet by sheet and cell by cell. `test/menuEnExcel.test.ts` pins both.
//
// ⚠️ A WORD IS WRITTEN AS A WORD (`inlineStr`), so a dish called *=1+1* is never a formula. A number is a number: *Precio* adds up.
// ⚠️ A CELL READ SAYS WHETHER IT WAS A NUMBER: Excel has already understood it, and only what came as a word may be in doubt.
// ⚠️ IT READS VALUES, NEVER FORMULAS, and answers `null` for what it cannot open: the old `.xls`, a file with a password.
// ============================================================================

export interface Celda {
  readonly texto: string;
  readonly numero: boolean;
}
export type Fila = readonly Celda[];
export interface Hoja {
  readonly nombre: string;
  readonly filas: readonly Fila[];
}

export const palabra = (texto: string): Celda => ({ texto, numero: false });
export const cifra = (texto: string): Celda => ({ texto, numero: true });

// ---- written ----

export interface HojaNueva extends Hoja {
  /** Each column's width, in letters. */
  readonly anchos: readonly number[];
  /** Its first row is headings: bold, and it stays in sight. */
  readonly conCabeza?: boolean;
}

// What XML cannot carry at all is left out; the rest is written with its name.
const xml = (texto: string): string =>
  texto.replace(/[^\t\n\r\u0020-\uD7FF\uE000-\uFFFD\u{10000}-\u{10FFFF}]/gu, '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] as string);

function letraDe(columna: number): string {
  return (columna >= 26 ? letraDe(Math.floor(columna / 26) - 1) : '') + String.fromCharCode(65 + (columna % 26));
}

const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const CABEZA_XML = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';

function hojaXml({ filas, anchos, conCabeza = false }: HojaNueva): string {
  const celda = ({ texto, numero }: Celda, fila: number, columna: number): string => {
    const estilo = conCabeza && fila === 0 ? ' s="1"' : numero ? ' s="2"' : '';
    if (texto === '') return '';
    const ref = `${letraDe(columna)}${fila + 1}`;
    return numero ? `<c r="${ref}"${estilo}><v>${xml(texto)}</v></c>` : `<c r="${ref}"${estilo} t="inlineStr"><is><t xml:space="preserve">${xml(texto)}</t></is></c>`;
  };
  return [
    `${CABEZA_XML}<worksheet xmlns="${NS}">`,
    conCabeza ? '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' : '',
    `<cols>${anchos.map((ancho, i) => `<col min="${i + 1}" max="${i + 1}" width="${ancho}" customWidth="1"/>`).join('')}</cols>`,
    `<sheetData>${filas.map((fila, i) => `<row r="${i + 1}">${fila.map((c, j) => celda(c, i, j)).join('')}</row>`).join('')}</sheetData></worksheet>`,
  ].join('');
}

const ESTILOS =
  `${CABEZA_XML}<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts>` +
  '<fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
  '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
  '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs></styleSheet>';

export function escribirLibro(hojas: readonly HojaNueva[]): Uint8Array<ArrayBuffer> {
  const tipo = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const archivos: [string, string][] = [
    [
      '[Content_Types].xml',
      `${CABEZA_XML}<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>` +
        `<Override PartName="/xl/workbook.xml" ContentType="${tipo}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${tipo}.styles+xml"/>` +
        `${hojas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${tipo}.worksheet+xml"/>`).join('')}</Types>`,
    ],
    ['_rels/.rels', `${CABEZA_XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `${CABEZA_XML}<workbook xmlns="${NS}" xmlns:r="${REL}"><sheets>${hojas.map((h, i) => `<sheet name="${xml(h.nombre)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    [
      'xl/_rels/workbook.xml.rels',
      `${CABEZA_XML}<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${hojas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${REL}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}` +
        `<Relationship Id="rId${hojas.length + 1}" Type="${REL}/styles" Target="styles.xml"/></Relationships>`,
    ],
    ['xl/styles.xml', ESTILOS],
    ...hojas.map((h, i): [string, string] => [`xl/worksheets/sheet${i + 1}.xml`, hojaXml(h)]),
  ];
  return empacar(archivos.map(([nombre, texto]) => [nombre, new TextEncoder().encode(texto)]));
}

function crc32(datos: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of datos) {
    crc ^= byte;
    for (let i = 0; i < 8; i += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const FIN = 0x06054b50;
const ENTRADA = 0x02014b50;
const LOCAL = 0x04034b50;
/** The first day a zip can say, 1980-01-01: when it was made is nobody's business. */
const DIA = 0x21;

/** A zip that keeps its files as they are: four hundred dishes are under half a megabyte. */
function empacar(archivos: readonly (readonly [string, Uint8Array])[]): Uint8Array<ArrayBuffer> {
  const nombres = archivos.map(([nombre]) => new TextEncoder().encode(nombre));
  const total = archivos.reduce((n, [, datos], i) => n + datos.length + 76 + 2 * (nombres[i] as Uint8Array).length, 22);
  const sale = new Uint8Array(total);
  const vista = new DataView(sale.buffer);
  const lugares: number[] = [];
  const crcs = archivos.map(([, datos]) => crc32(datos));
  let at = 0;
  // The thirteen fields a file's own header and the index's entry share.
  const comun = (desde: number, i: number, largo: number) => {
    vista.setUint16(desde, 20, true);
    vista.setUint16(desde + 2, 0x0800, true);
    vista.setUint16(desde + 8, DIA, true);
    vista.setUint32(desde + 10, crcs[i] as number, true);
    vista.setUint32(desde + 14, largo, true);
    vista.setUint32(desde + 18, largo, true);
    vista.setUint16(desde + 22, (nombres[i] as Uint8Array).length, true);
  };
  archivos.forEach(([, datos], i) => {
    lugares.push(at);
    vista.setUint32(at, LOCAL, true);
    comun(at + 4, i, datos.length);
    sale.set(nombres[i] as Uint8Array, at + 30);
    at += 30 + (nombres[i] as Uint8Array).length;
    sale.set(datos, at);
    at += datos.length;
  });
  const indice = at;
  archivos.forEach(([, datos], i) => {
    vista.setUint32(at, ENTRADA, true);
    vista.setUint16(at + 4, 20, true);
    comun(at + 6, i, datos.length);
    vista.setUint32(at + 42, lugares[i] as number, true);
    sale.set(nombres[i] as Uint8Array, at + 46);
    at += 46 + (nombres[i] as Uint8Array).length;
  });
  vista.setUint32(at, FIN, true);
  vista.setUint16(at + 8, archivos.length, true);
  vista.setUint16(at + 10, archivos.length, true);
  vista.setUint32(at + 12, at - indice, true);
  vista.setUint32(at + 16, indice, true);
  return sale;
}

// ---- read ----

/** Past this an entry is no menu, and opening it could hold the window. */
const MAX_BYTES = 40_000_000;

async function inflar(datos: Uint8Array): Promise<Uint8Array> {
  const corriente = new Blob([datos as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(corriente).arrayBuffer());
}

function archivosDe(bytes: Uint8Array): Map<string, () => Promise<string>> | null {
  const vista = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let fin = bytes.length - 22;
  while (fin >= 0 && vista.getUint32(fin, true) !== FIN) fin -= 1;
  if (fin < 0) return null;
  const archivos = new Map<string, () => Promise<string>>();
  let at = vista.getUint32(fin + 16, true);
  for (let n = vista.getUint16(fin + 10, true); n > 0 && vista.getUint32(at, true) === ENTRADA; n -= 1) {
    const metodo = vista.getUint16(at + 10, true);
    const largo = vista.getUint32(at + 20, true);
    const abierto = vista.getUint32(at + 24, true);
    const nombre = vista.getUint16(at + 28, true);
    const local = vista.getUint32(at + 42, true);
    archivos.set(new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nombre)), async () => {
      if (abierto > MAX_BYTES) throw new Error('libroDeExcel: too large');
      const desde = local + 30 + vista.getUint16(local + 26, true) + vista.getUint16(local + 28, true);
      const datos = bytes.subarray(desde, desde + largo);
      return new TextDecoder().decode(metodo === 0 ? datos : await inflar(datos));
    });
    at += 46 + nombre + vista.getUint16(at + 30, true) + vista.getUint16(at + 32, true);
  }
  return archivos;
}

const SIGNOS: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function sinXml(texto: string): string {
  return texto.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (todo, hex?: string, dec?: string, signo?: string) =>
    hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : (SIGNOS[signo ?? ''] ?? todo),
  );
}

function textoDe(dentro: string): string {
  // `rPh` is how a word is read aloud in Japanese, inside the same cell.
  const partes = [...dentro.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1] as string);
  return sinXml(partes.join('')).replace(/\s+/g, ' ').trim();
}

function columnaDe(ref: string): number {
  return [...ref].reduce((n, letra) => n * 26 + letra.charCodeAt(0) - 64, 0) - 1;
}

const VACIA = palabra('');

function filasDe(hoja: string, comunes: readonly string[]): Fila[] {
  return [...hoja.matchAll(/<row(?:\s[^>]*?)?>([\s\S]*?)<\/row>/g)].map(([, fila = '']) => {
    const celdas: Celda[] = [];
    for (const [, atributos = '', dentro = ''] of fila.matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const tipo = /\st="(\w+)"/.exec(atributos)?.[1] ?? 'n';
      const valor = /<v[^>]*>([\s\S]*?)<\/v>/.exec(dentro)?.[1] ?? '';
      const ref = /\sr="([A-Z]+)\d+"/.exec(atributos)?.[1];
      const at = ref === undefined ? celdas.length : columnaDe(ref);
      while (celdas.length < at) celdas.push(VACIA);
      if (tipo === 'n') celdas[at] = valor === '' ? VACIA : cifra(valor);
      // *VERDADERO* and *FALSO*, which Excel makes of a word typed so.
      else if (tipo === 'b') celdas[at] = palabra(valor === '1' ? 'sí' : 'no');
      else celdas[at] = palabra(tipo === 's' ? (comunes[Number(valor)] ?? '') : tipo === 'inlineStr' ? textoDe(dentro) : tipo === 'str' ? textoDe(`<t>${valor}</t>`) : '');
    }
    return celdas;
  });
}

/** Its sheets, in order; `null` for what is not a workbook this can open. */
export async function leerLibro(bytes: Uint8Array): Promise<readonly Hoja[] | null> {
  try {
    const archivos = archivosDe(bytes);
    const libro = await archivos?.get('xl/workbook.xml')?.();
    if (archivos === null || libro === undefined) return null;
    const enlaces = [...((await archivos.get('xl/_rels/workbook.xml.rels')?.()) ?? '').matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]);
    const comunes = [...((await archivos.get('xl/sharedStrings.xml')?.()) ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1] as string));
    const hojas: Hoja[] = [];
    for (const [uno] of libro.matchAll(/<(?:\w+:)?sheet\s[^>]*>/g)) {
      const rel = /r:id="([^"]+)"/.exec(uno)?.[1] ?? '';
      const destino = /Target="([^"]+)"/.exec(enlaces.find((enlace) => enlace.includes(`Id="${rel}"`)) ?? '')?.[1];
      const hoja = destino === undefined ? undefined : await archivos.get(destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`)?.();
      if (hoja !== undefined) hojas.push({ nombre: sinXml(/\sname="([^"]*)"/.exec(uno)?.[1] ?? ''), filas: filasDe(hoja, comunes) });
    }
    return hojas.length === 0 ? null : hojas;
  } catch {
    return null;
  }
}

/** The same menu saved as text (`.csv`): one sheet, all of it words. Excel in Spanish parts it with `;` and may use the old Windows letters. */
export function leerCsv(bytes: Uint8Array): Hoja {
  let texto: string;
  try {
    texto = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  } catch {
    texto = new TextDecoder('windows-1252').decode(bytes);
  }
  texto = texto.replace(/^\ufeff/, '');
  const primera = texto.split(/\r?\n/, 1)[0] ?? '';
  const parte = [';', '\t', ','].reduce((mejor, uno) => (primera.split(uno).length > primera.split(mejor).length ? uno : mejor));
  const filas: Celda[][] = [[]];
  let celda = '';
  let entre = false;
  const cierra = () => {
    (filas.at(-1) as Celda[]).push(palabra(celda.replace(/\s+/g, ' ').trim()));
    celda = '';
  };
  for (let i = 0; i < texto.length; i += 1) {
    const c = texto[i] as string;
    if (entre) {
      if (c !== '"') celda += c;
      else if (texto[i + 1] === '"') {
        celda += '"';
        i += 1;
      } else entre = false;
    } else if (c === '"' && celda === '') entre = true;
    else if (c === parte) cierra();
    else if (c === '\n') {
      cierra();
      filas.push([]);
    } else if (c !== '\r') celda += c;
  }
  cierra();
  return { nombre: '', filas };
}
