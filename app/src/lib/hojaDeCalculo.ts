// ============================================================================
// AN EXCEL SHEET, AS LINES OF TEXT (card wera-mx/pendientes#61). An `.xlsx` is a zip of XML, and a list of
// products needs one sheet's words and numbers out of it: this reads those with what the browser already
// has, so neither app carries a spreadsheet library for one button.
//
// ⚠️ IT READS THE FIRST SHEET, THE VALUES AND NEVER THE FORMULAS. The old `.xls` is another format, and it
// answers `null` for it and for anything else it cannot open.
// ============================================================================

import { SCALE, formatDecimal } from '@tienda/money';

const CENTAVOS = 10 ** SCALE.money;
const FIN = 0x06054b50;
const ENTRADA = 0x02014b50;
/** Past this an entry is no list of products, and opening it could hold the window. */
const MAX_BYTES = 40_000_000;

async function inflar(datos: Uint8Array): Promise<Uint8Array> {
  const corriente = new Blob([datos as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(corriente).arrayBuffer());
}

/** The zip's files, each read only when it is asked for. */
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
    const key = new TextDecoder().decode(bytes.subarray(at + 46, at + 46 + nombre));
    archivos.set(key, async () => {
      if (abierto > MAX_BYTES) throw new Error('hojaDeCalculo: too large');
      const desde = local + 30 + vista.getUint16(local + 26, true) + vista.getUint16(local + 28, true);
      const datos = bytes.subarray(desde, desde + largo);
      return new TextDecoder().decode(metodo === 0 ? datos : await inflar(datos));
    });
    at += 46 + nombre + vista.getUint16(at + 30, true) + vista.getUint16(at + 32, true);
  }
  return archivos;
}

const SIGNOS: Readonly<Record<string, string>> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };

function texto(xml: string): string {
  // `rPh` is how a word is read aloud in Japanese, inside the same cell.
  const partes = [...xml.replace(/<rPh[\s\S]*?<\/rPh>/g, '').matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => m[1]);
  return partes
    .join('')
    .replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (todo, hex?: string, dec?: string, signo?: string) =>
      hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : SIGNOS[signo ?? ''] ?? todo,
    )
    .replace(/\s+/g, ' ');
}

/** 19.499999999999996 is how Excel keeps 19.50. */
function numero(crudo: string): string {
  const n = Number(crudo);
  if (!Number.isFinite(n) || Number.isInteger(n)) return crudo;
  return formatDecimal(Math.round(n * CENTAVOS), SCALE.money);
}

function columna(ref: string): number {
  return [...ref.replace(/\d/g, '')].reduce((n, letra) => n * 26 + letra.charCodeAt(0) - 64, 0) - 1;
}

/** The first sheet of a workbook, a tab between cells and a line for each row that has something. */
export async function textoDeExcel(bytes: Uint8Array): Promise<string | null> {
  try {
    const archivos = archivosDe(bytes);
    const libro = await archivos?.get('xl/workbook.xml')?.();
    if (archivos === null || libro === undefined) return null;
    const rel = /<(?:\w+:)?sheet\s[^>]*?r:id="([^"]+)"/.exec(libro)?.[1] ?? '';
    const enlaces = (await archivos.get('xl/_rels/workbook.xml.rels')?.()) ?? '';
    const enlace = [...enlaces.matchAll(/<Relationship\s[^>]*>/g)].map((m) => m[0]).find((uno) => uno.includes(`Id="${rel}"`));
    const destino = /Target="([^"]+)"/.exec(enlace ?? '')?.[1] ?? 'worksheets/sheet1.xml';
    const hoja = await archivos.get(destino.startsWith('/') ? destino.slice(1) : `xl/${destino}`)?.();
    if (hoja === undefined) return null;
    const comunes = [...((await archivos.get('xl/sharedStrings.xml')?.()) ?? '').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => texto(m[1]));

    const filas = [...hoja.matchAll(/<row[^>]*?>([\s\S]*?)<\/row>/g)].map(([, fila]) => {
      const celdas: string[] = [];
      for (const [, atributos, dentro = ''] of fila.matchAll(/<c((?:\s[^>]*?)?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
        const tipo = /\st="(\w+)"/.exec(atributos)?.[1] ?? 'n';
        const valor = /<v[^>]*>([\s\S]*?)<\/v>/.exec(dentro)?.[1] ?? '';
        const ref = /\sr="([A-Z]+)\d+"/.exec(atributos)?.[1];
        const at = ref === undefined ? celdas.length : columna(ref);
        while (celdas.length < at) celdas.push('');
        celdas[at] =
          tipo === 's' ? comunes[Number(valor)] ?? '' : tipo === 'inlineStr' ? texto(dentro) : tipo === 'str' ? texto(`<t>${valor}</t>`) : tipo === 'n' && valor !== '' ? numero(valor) : '';
      }
      return celdas.map((celda) => celda.trim()).join('\t');
    });
    return filas.filter((fila) => fila.trim() !== '').join('\n');
  } catch {
    return null;
  }
}

/** A text file: Excel in Spanish still writes its CSV in the old Windows letters. */
export function textoDeCsv(bytes: Uint8Array): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes).replace(/^\ufeff/, '');
  } catch {
    return new TextDecoder('windows-1252').decode(bytes);
  }
}
