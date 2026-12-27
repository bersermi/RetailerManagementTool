// ============================================================================
// WHAT SHE TYPES AT A COUNTER WITH A KEYBOARD (card wera-mx/pendientes#66): *cilantro* finds it, and
// *2\*cilantro* finds it and says how many. Pure; the screens decide what Enter does with it.
//
// ⚠️ ONLY A COMPUTER READS THE STAR. On a phone the box is a search and nothing else.
// ============================================================================

import { searchTerm, type CatalogEntry } from '@/api/catalog';
import { MAX_ENTEROS } from '@/cart/bascula';
import { cantidadSinComas } from '@/format/escrita';

export interface Captura {
  /** The number before the star as she typed it, or `null` without one. */
  readonly cuanto: string | null;
  /** What to look for. */
  readonly busca: string;
}

export function leerCaptura(typed: string): Captura {
  const partes = /^\s*(\d+(?:[.,]\d*)?|[.,]\d+)\s*\*\s*(.*)$/.exec(typed);
  return partes === null ? { cuanto: null, busca: typed } : { cuanto: partes[1].replace(/^(?=[.,])/, '0').replace(/[.,]$/, ''), busca: partes[2] };
}

/**
 * Whether a typed quantity has more whole digits than a pad takes (`MAX_ENTEROS`). ⚠️ A bar code scanned
 * before a star is thirteen digits: sold, it is a figure the database never accepts.
 */
export function pasaDelTope(typed: string, unitCode: string): boolean {
  const enteros = (cantidadSinComas(typed, unitCode) ?? '').trim().split('.')[0].replace(/^0+/, '');
  return enteros.length > MAX_ENTEROS.cantidad;
}

/**
 * What was found, with the names that begin as she typed first, then those with a word that does. ⚠️ Enter
 * takes the first one, so *pan* must be the bread and not the *Empanizador* that sells more.
 */
export function primeroElQueEmpieza(found: readonly CatalogEntry[], busca: string): readonly CatalogEntry[] {
  const term = searchTerm(busca);
  if (term === '') return found;
  const lugar = (entry: CatalogEntry) => {
    const name = searchTerm(entry.name);
    return name.startsWith(term) ? 0 : ` ${name}`.includes(` ${term}`) ? 1 : 2;
  };
  return [0, 1, 2].flatMap((n) => found.filter((entry) => lugar(entry) === n));
}
