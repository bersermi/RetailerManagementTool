// ============================================================================
// FROM THE MENU SHE WROTE TO DISHES SHE CAN CORRECT. Reads her text (`@/vecinos/menu`'s `menuDe`) and
// proposes categories, dishes, sizes and choices, for a screen that shows them before anything is kept.
//
//   Guisados: mole, milanesa, rajas              a set of choices
//   Agua del día vaso $18 litro $35              a dish with two sizes
//   Chilaquiles - verdes o rojos $75             a dish with two choices
//
// ⚠️ NO LINE IS LOST: each one comes back as a category, a dish or a set of choices.
// ⚠️ NO PRICE IS GUESSED: every price is one `menuDe` read, or an amount with `$` right after a size
// this file knows. Anything else is a dish with no price and a `duda`, in her own words.
// ⚠️ NO SCREEN USES IT YET.
// ============================================================================

import { menuDe, type RenglonDeMenu } from '@/vecinos/menu';

/** Why she has to look at a dish: it names no price, or names one that reads more than one way. */
export type Duda = 'sinPrecio' | 'precioNoClaro';

/** `precio` in integer centavos. */
export interface TamanoPropuesto {
  readonly nombre: string;
  readonly precio: number;
}

export interface PlatilloPropuesto {
  readonly nombre: string;
  readonly descripcion: string | null;
  /** In integer centavos; `null` when it has sizes or a `duda`. */
  readonly precio: number | null;
  readonly tamanos: readonly TamanoPropuesto[];
  /** What she lets them choose, read from her description; it stays in the description too. */
  readonly opciones: readonly string[];
  readonly duda: Duda | null;
}

export interface GrupoPropuesto {
  readonly titulo: string;
  readonly opciones: readonly string[];
}

export interface CategoriaPropuesta {
  readonly titulo: string | null;
  readonly platillos: readonly PlatilloPropuesto[];
  readonly grupos: readonly GrupoPropuesto[];
}

const MEDIDA = '(?:medio|media|1/2|1/4|½|¼|1)\\s+(?:litro|orden|kilo|l|kg)|litro|kilo|vaso|jarra|taza|chic[oa]|median[oa]|grande|individual|familiar|complet[oa]|orden|media|pieza';
/** A size and its amount, `$` required: *vaso $18*, *1/2 orden: $40*. */
const TAMANO = new RegExp(`(?<![\\p{L}\\d/])(${MEDIDA})\\s*[:=\\-–—.…]*\\s*\\$\\s?(\\d{1,3}(?:,\\d{3})+|\\d{1,5})(?:\\.(\\d{2}))?(?![\\d.,]*\\d)`, 'giu');

/** What may stand between two sizes, or around them. */
const SEPARADOR = /^[\s,;/|()·.\-–—]*(?:[yo]\s+)?$/iu;

/** A line before a colon that tells something, and offers no choice. */
const NO_ES_GRUPO = /^(?:incluye|horarios?|abrimos|pedidos?|tel[eé]fono|tel|whatsapp|direcci[oó]n|nota|servicio|env[ií]os?|promoci[oó]n|pago|acepta)/iu;

function tieneMonto(linea: string): boolean {
  return /\$|\d\s?(?:pesos|mxn)\b/i.test(linea);
}

function tamanosDe(linea: string): { nombre: string; tamanos: TamanoPropuesto[] } | null {
  const hallados = [...linea.matchAll(TAMANO)];
  if (hallados.length < 2) return null;
  const inicio = hallados[0].index;
  let hasta = inicio;
  for (const uno of hallados) {
    if (!SEPARADOR.test(linea.slice(hasta, uno.index))) return null;
    hasta = uno.index + uno[0].length;
  }
  if (!SEPARADOR.test(linea.slice(hasta))) return null;

  const nombre = linea.slice(0, inicio).replace(/[\s.…:,(=\-–—]+$/u, '');
  if (nombre === '' || tieneMonto(nombre)) return null;
  const tamanos = hallados.map((uno) => ({
    nombre: uno[1].charAt(0).toLocaleUpperCase('es-MX') + uno[1].slice(1),
    precio: Number(uno[2].replace(/,/g, '')) * 100 + Number(uno[3] ?? '0'),
  }));
  // The same size twice reads as a mistake of hers, and only she knows which amount holds.
  if (new Set(tamanos.map((uno) => uno.nombre.toLocaleLowerCase('es-MX'))).size < tamanos.length) return null;
  return { nombre, tamanos };
}

/** *verdes o rojos, con huevo* → two; *res, pollo o cerdo* → three; anything less clear → none. */
function opcionesDe(descripcion: string | null): string[] {
  if (descripcion === null) return [];
  const partes = descripcion.replace(/\.$/, '').split(/\s*,\s*/);
  const conO = partes.findIndex((parte) => /\s[ou]\s/iu.test(parte));
  // Choices are the whole description, or its first part: *sopa, arroz, pollo o res* lists what comes with it.
  if (conO === -1 || (conO > 0 && conO < partes.length - 1)) return [];
  const juntas = partes.slice(0, conO + 1).flatMap((parte) => parte.split(/\s+[ou]\s+/iu));
  const limpias = juntas.map((una, i) => (i === 0 ? una.replace(/^(?:a elegir:?|con|de|en)\s+/iu, '') : una).trim());
  if (conO > 0 && /^(?:con|incluye|sopa|arroz|consom[eé])(?:\s|$)/iu.test(partes[0])) return [];
  const claras = limpias.every((una) => una !== '' && una.split(' ').length <= 3 && !/\sy\s|\d|:/iu.test(una));
  return claras ? limpias : [];
}

function grupoDe(linea: string): GrupoPropuesto | null {
  const m = /^([^:]{2,40}):\s*(\S.*)$/u.exec(linea);
  if (m === null || tieneMonto(linea) || NO_ES_GRUPO.test(m[1])) return null;
  const opciones = m[2]
    .replace(/\.$/, '')
    .split(/\s*[,;/]\s*|\s+[oyu]\s+/iu)
    .map((una) => una.trim())
    .filter((una) => una !== '');
  if (opciones.length < 2 || opciones.some((una) => /\d/.test(una))) return null;
  return { titulo: m[1].trim(), opciones };
}

function enMayusculas(linea: string): boolean {
  return /\p{Lu}{4}/u.test(linea) && linea === linea.toLocaleUpperCase('es-MX');
}

function escritoDe(renglon: RenglonDeMenu): string {
  return renglon.descripcion === null ? renglon.nombre : `${renglon.nombre} - ${renglon.descripcion}`;
}

function platilloDe(renglon: RenglonDeMenu): PlatilloPropuesto {
  if (renglon.precio === null) {
    const conTamanos = tamanosDe(renglon.nombre);
    if (conTamanos !== null) {
      const guion = /^(.*?\S)\s+[-–—]\s+(\S.*)$/u.exec(conTamanos.nombre);
      const descripcion = guion?.[2] ?? null;
      return { nombre: guion?.[1] ?? conTamanos.nombre, descripcion, precio: null, tamanos: conTamanos.tamanos, opciones: opcionesDe(descripcion), duda: null };
    }
  }
  const duda = renglon.precio !== null ? null : /\d/.test(renglon.nombre) ? 'precioNoClaro' : 'sinPrecio';
  return { nombre: renglon.nombre, descripcion: renglon.descripcion, precio: renglon.precio, tamanos: [], opciones: opcionesDe(renglon.descripcion), duda };
}

/** Her menu as dishes to correct — `[]` for a text with nothing in it. */
export function propuestaDe(texto: string): CategoriaPropuesta[] {
  const propuesta: { titulo: string | null; platillos: PlatilloPropuesto[]; grupos: GrupoPropuesto[] }[] = [];
  for (const seccion of menuDe(texto)) {
    // Capitals open a category only in a menu whose dishes are not all written that way.
    const gritaTodo = !seccion.renglones.some((uno) => uno.precio !== null && !enMayusculas(uno.nombre));
    let actual: (typeof propuesta)[number] = { titulo: seccion.titulo, platillos: [], grupos: [] };
    if (seccion.titulo !== null || seccion.renglones.length > 0) propuesta.push(actual);
    seccion.renglones.forEach((renglon, i) => {
      const linea = escritoDe(renglon);
      const sinMonto = renglon.precio === null && !/\d/.test(linea);
      const abre = sinMonto && i < seccion.renglones.length - 1 && (/:$/u.test(linea) || (!gritaTodo && renglon.descripcion === null && enMayusculas(linea)));
      if (abre) {
        const titulo = linea.replace(/\s*:$/u, '');
        if (actual.titulo === null && actual.platillos.length === 0 && actual.grupos.length === 0) propuesta.pop();
        actual = { titulo, platillos: [], grupos: [] };
        propuesta.push(actual);
        return;
      }
      const grupo = renglon.precio === null ? grupoDe(linea) : null;
      if (grupo !== null) actual.grupos.push(grupo);
      else actual.platillos.push(platilloDe(renglon));
    });
  }
  return propuesta;
}

/** How many dishes wait for her to look at them. */
export function porRevisar(propuesta: readonly CategoriaPropuesta[]): number {
  return propuesta.reduce((suma, categoria) => suma + categoria.platillos.filter((uno) => uno.duda !== null).length, 0);
}
