// ============================================================================
// HER OWN LIST OF PRODUCTS, READ (card wera-mx/pendientes#61): what she pasted from Excel or another app, or
// what a file held, one product to a line. Pure: nothing here is kept until she has seen it and said yes.
//
// ⚠️ NOTHING IS GUESSED IN SILENCE. A line that is not understood keeps its own words and says why, and a
// line without its unit takes the one she picked for all of them, drawn beside the price.
// ============================================================================

import type { CatalogEntry, UnitBases, UnitFactors } from '@/api/catalog';
import { searchKey } from '@/api/catalog';
import {
  familyRow,
  parsePesos,
  pricePerBase,
  priceRow,
  variantRow,
  type FamilyInsert,
  type PriceInsert,
  type VariantInsert,
} from '@/api/catalogWrite';
import { sinComas } from '@/format/escrita';

/** One line of hers. `precio` is `null` when it has none, and `''` when it has one nobody can read. */
export interface Renglon {
  readonly nombre: string;
  readonly precio: string | null;
  readonly unidad: string | null;
  readonly pasillo: string | null;
}

/** How she writes a unit, folded. ⚠️ What is not here is not a unit: it stays in the product's name. */
const UNIDADES: Readonly<Record<string, string>> = {
  kg: 'kg', kgs: 'kg', kilo: 'kg', kilos: 'kg', k: 'kg', kilogramo: 'kg', kilogramos: 'kg',
  pza: 'pza', pzas: 'pza', pz: 'pza', pieza: 'pza', piezas: 'pza', unidad: 'pza',
  manojo: 'manojo', manojos: 'manojo',
  l: 'l', lt: 'l', lts: 'l', litro: 'l', litros: 'l',
};

/** A longer number is a bar code, never a price. */
const PRECIO_MAX_CIFRAS = 6;

const plegado = (text: string) =>
  text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[.:]/g, '').trim();

/**
 * A name with its accents off, to tell hers from what she pasted: people write *Aguayon* for *Aguayón*. ⚠️ `\u00f1` IS A LETTER AND NOT AN ACCENT:
 * *caña* and *cana* are two products, so this is neither `plegado` nor `searchTerm`. ⚠️ The database keeps the two spellings apart
 * (`normalize_name`), so nothing refuses a second one: this is what stops it.
 */
export function sinAcentos(name: string): string {
  // What a Mac copies brings the accent as a letter of its own.
  return Array.from(searchKey(name.normalize('NFC')), (c) => (c === '\u00f1' ? c : c.normalize('NFD').replace(/[\u0300-\u036f]/g, ''))).join('');
}

function unidadDe(text: string): string | null {
  return UNIDADES[plegado(text).replace(/^(por|el|la|x|\/)\s*/, '')] ?? null;
}

/** *$1,250.00*, *19,50* and *24* as `parsePesos` reads them; `null` when it is no number. */
export function precioEscrito(text: string): string | null {
  const limpio = text.replace(/[$\s]|mxn/gi, '').replace(/,$/, '');
  if (!/^\d[\d.,]*$/.test(limpio)) return null;
  const conPunto = sinComas(limpio, 2);
  if (conPunto === null || !/^\d+(\.\d*)?$/.test(conPunto) || conPunto.split('.')[0].length > PRECIO_MAX_CIFRAS) return null;
  return conPunto;
}

/** *$24/kg* or *24 kg* in one cell. */
function precioConUnidad(text: string): { precio: string; unidad: string | null } | null {
  const partes = /^(\$?\s*[\d.,]+)\s*(.*)$/.exec(text.trim());
  if (partes === null) return null;
  const precio = precioEscrito(partes[1]);
  if (precio === null) return null;
  if (partes[2] === '') return { precio, unidad: null };
  const unidad = unidadDe(partes[2]);
  return unidad === null ? null : { precio, unidad };
}

function celdas(linea: string, sep: string): readonly string[] {
  const out: string[] = [];
  let celda = '';
  let dentro = false;
  for (let i = 0; i < linea.length; i += 1) {
    const c = linea[i];
    if (c === '"') {
      if (dentro && linea[i + 1] === '"') {
        celda += '"';
        i += 1;
      } else if (dentro || celda.trim() === '') dentro = !dentro;
      else celda += c;
    } else if (c === sep && !dentro) {
      out.push(celda.trim());
      celda = '';
    } else celda += c;
  }
  return [...out, celda.trim()];
}

/** What stands between two columns, or `null` for lines written by hand. */
function separador(lineas: readonly string[]): string | null {
  const casiTodas = (prueba: RegExp) => lineas.filter((linea) => prueba.test(linea)).length * 2 > lineas.length;
  if (lineas.some((linea) => linea.includes('\t'))) return '\t';
  if (casiTodas(/;/)) return ';';
  // *1,250* is one number: a comma between two figures alone does not make columns.
  return casiTodas(/[^\d\s]\s*,|,\s*[^\d\s]/) ? ',' : null;
}

interface Columnas {
  readonly nombre: number;
  readonly precio: number;
  readonly unidad: number;
  readonly pasillo: number;
}

/** The line that names the columns. ⚠️ What it sells at wins over what it cost her. */
function encabezado(fila: readonly string[]): Columnas | null {
  const nombres = fila.map(plegado);
  const donde = (...pruebas: readonly RegExp[]) => {
    for (const prueba of pruebas) {
      const at = nombres.findIndex((nombre) => prueba.test(nombre));
      if (at >= 0) return at;
    }
    return -1;
  };
  const nombre = donde(/^(nombre|producto|articulo)/, /descripcion|nombre|producto|articulo/);
  const precio = donde(/precio.*(venta|publico|menudeo)/, /^(venta|publico|menudeo)$/, /^precio(?!.*(compra|costo|mayoreo))/);
  if (nombre < 0 || precio < 0 || nombre === precio) return null;
  return { nombre, precio, unidad: donde(/^(unidad|medida|u|um)( |$)/), pasillo: donde(/pasillo|categoria|departamento|familia|linea/) };
}

function deColumnas(fila: readonly string[], columnas: Columnas | null): Renglon | null {
  if (columnas !== null) {
    const nombre = fila[columnas.nombre] ?? '';
    const escrito = fila[columnas.precio] ?? '';
    const leido = precioConUnidad(escrito);
    if (nombre === '') return null;
    return {
      nombre,
      precio: escrito === '' ? null : leido?.precio ?? '',
      unidad: unidadDe(fila[columnas.unidad] ?? '') ?? leido?.unidad ?? null,
      pasillo: fila[columnas.pasillo] || null,
    };
  }
  const at = fila.findIndex((celda) => /[^\W\d_]|[^\x00-\x7f]/.test(celda) && unidadDe(celda) === null);
  if (at < 0) return null;
  const resto = fila.slice(at + 1);
  const leido = resto.map(precioConUnidad).find((uno) => uno !== null) ?? null;
  // *Jitomate 22 kg* in one cell, with the next ones empty.
  if (resto.every((celda) => celda === '')) return aMano(fila[at]);
  return {
    nombre: fila[at],
    precio: leido?.precio ?? null,
    unidad: leido?.unidad ?? resto.map(unidadDe).find((una) => una !== null) ?? null,
    pasillo: null,
  };
}

/** *Tortilla de maíz 24 kg*: the last number of the line, and its unit after it. */
function aMano(linea: string): Renglon {
  const partes = /^(.*?[^\s$])[\s\-–:,;.]*\s\$?\s*(\d[\d.,]*)\s*(?:\/|por|el|x)?\s*([^\s\d]*)$/i.exec(linea);
  const precio = partes === null ? null : precioEscrito(partes[2]);
  const unidad = partes === null || partes[3] === '' ? null : unidadDe(partes[3]);
  if (partes === null || precio === null || (partes[3] !== '' && unidad === null)) {
    return { nombre: linea, precio: null, unidad: null, pasillo: null };
  }
  return { nombre: partes[1].replace(/\s+a$/i, ''), precio, unidad, pasillo: null };
}

export function leerLista(texto: string): readonly Renglon[] {
  const lineas = texto.split(/\r\n|\r|\n/).filter((linea) => linea.trim() !== '');
  const sep = separador(lineas);
  if (sep === null) return lineas.map((linea) => aMano(linea.trim()));
  const filas = lineas.map((linea) => celdas(linea, sep));
  // A sheet often opens with its title: what stands above the columns' names is not a product.
  const cabeza = filas.slice(0, 10).findIndex((fila) => encabezado(fila) !== null);
  const columnas = cabeza < 0 ? null : encabezado(filas[cabeza]);
  return filas
    .slice(cabeza + 1)
    .map((fila) => deColumnas(fila, columnas))
    .filter((uno): uno is Renglon => uno !== null);
}

export type Estado = 'nuevo' | 'cambia' | 'igual' | 'sinPrecio' | 'ilegible' | 'otraUnidad' | 'retirado' | 'repetido' | 'dudoso';

export interface Visto {
  readonly nombre: string;
  /** Centavos for one `unidad`; `null` when the line gave none that can be read. */
  readonly centavos: number | null;
  readonly unidad: string;
  readonly pasillo: string | null;
  readonly estado: Estado;
  /** The product she already has, on a line that names one. */
  readonly entry: CatalogEntry | null;
  /** Two or more of hers it may be, told apart by an accent alone: she says which. */
  readonly entre: readonly CatalogEntry[];
}

/** Which of hers she said a line is, by `sinAcentos` of the line. */
export type Elegidos = Readonly<Record<string, string>>;

/** Each line against what the shop has: the same name, or the same but for its accents. `sinUnidad` is what a new product sells by when its line does not say. */
export function verLista(
  renglones: readonly Renglon[],
  entries: readonly CatalogEntry[],
  retirados: readonly string[],
  factors: UnitFactors,
  sinUnidad: string,
  elegidos: Elegidos = {},
): readonly Visto[] {
  const suyos = new Map(entries.map((entry) => [searchKey(entry.name), entry]));
  const parecidos = new Map<string, CatalogEntry[]>();
  for (const entry of entries) parecidos.set(sinAcentos(entry.name), [...(parecidos.get(sinAcentos(entry.name)) ?? []), entry]);
  const fuera = new Set(retirados.map(sinAcentos));
  const ya = new Set<string>();
  return renglones.map(({ nombre: crudo, precio, unidad: dicha, pasillo }) => {
    const nombre = crudo.normalize('NFC').replace(/\s+/g, ' ').trim();
    const llano = sinAcentos(nombre);
    const iguales = parecidos.get(llano) ?? [];
    // Written just as one of hers, it is that one.
    const entry = suyos.get(searchKey(nombre)) ?? (iguales.length === 1 ? iguales[0] : iguales.find(({ id }) => id === elegidos[llano])) ?? null;
    const entre = suyos.has(searchKey(nombre)) || iguales.length < 2 ? [] : iguales;
    const key = entry?.id ?? llano;
    const unidad = dicha ?? entry?.priceUnit ?? sinUnidad;
    const leido = precio === null || precio === '' ? null : parsePesos(precio);
    const centavos = leido !== null && pricePerBase(leido, factors[unidad] ?? '') !== null ? leido : null;
    const repetido = ya.has(key);
    ya.add(key);
    const estado = (): Estado => {
      if (repetido) return 'repetido';
      if (precio === null || leido === 0) return iguales.length === 0 ? 'sinPrecio' : 'igual';
      if (centavos === null) return 'ilegible';
      if (entry === null && entre.length > 0) return 'dudoso';
      if (entry === null) return fuera.has(llano) ? 'retirado' : 'nuevo';
      if (entry.priceUnit !== unidad) return 'otraUnidad';
      return entry.centavos === centavos ? 'igual' : 'cambia';
    };
    return { nombre, centavos, unidad, pasillo, estado: estado(), entry, entre };
  });
}

export const TAKEN_NAMES_KEY = ['catalog', 'taken-names'] as const;

/** What a new product's name is checked against beyond the products in view. */
export interface TakenNames {
  readonly familias: readonly { readonly id: string; readonly name: string }[];
  readonly retirados: readonly string[];
}

export interface Altas {
  readonly familias: readonly (FamilyInsert & { readonly id: string })[];
  readonly productos: readonly (VariantInsert & { readonly id: string })[];
  readonly precios: readonly (PriceInsert & { readonly id: string })[];
}

/**
 * The rows of every new product, with ids of the phone's own.
 *
 * ⚠️ THE IDS ARE MADE HERE, BEFORE ANYTHING IS SENT, so that sending the same three lists again after a cut
 * adds only what is missing. That is what stands in for one transaction, and why no migration was needed.
 *
 * ⚠️ THE AISLE IS HER COLUMN, OR THE PRODUCT'S OWN NAME, as the form's is until she picks one: attaching a
 * product to an aisle by its first word is the silence the owner ruled out on 2026-09-23.
 */
export function altasDe(
  vistos: readonly Visto[],
  workspaceId: string,
  familias: readonly { readonly id: string; readonly name: string }[],
  factors: UnitFactors,
  bases: UnitBases,
  today: string,
  newId: () => string,
): Altas {
  // As its products: *Lacteos* goes to the *Lácteos* she has. Written just as one of hers, that one.
  const porNombre = new Map(familias.map((una) => [sinAcentos(una.name), una.id]));
  const exactas = new Map(familias.map((una) => [searchKey(una.name), una.id]));
  const altas = { familias: [] as Altas['familias'][number][], productos: [] as Altas['productos'][number][], precios: [] as Altas['precios'][number][] };
  for (const visto of vistos) {
    if (visto.estado !== 'nuevo' || visto.centavos === null) continue;
    const perBase = pricePerBase(visto.centavos, factors[visto.unidad] ?? '');
    if (perBase === null) continue;
    const pasillo = visto.pasillo ?? visto.nombre;
    let familyId = exactas.get(searchKey(pasillo)) ?? porNombre.get(sinAcentos(pasillo));
    if (familyId === undefined) {
      familyId = newId();
      porNombre.set(sinAcentos(pasillo), familyId);
      altas.familias.push({ id: familyId, ...familyRow(workspaceId, pasillo) });
    }
    const id = newId();
    const draft = { name: visto.nombre, familyId, familyName: pasillo, unitCode: visto.unidad, pricePesos: '' };
    altas.productos.push({ id, ...variantRow(workspaceId, familyId, draft, bases) });
    altas.precios.push({ id: newId(), ...priceRow(workspaceId, id, perBase, today) });
  }
  return altas;
}
