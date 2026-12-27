// ============================================================================
// WHAT A TYPED COMMA MEANS (card wera-mx/pendientes#224). Pure, and the only file that decides it: what a screen shows
// and what it saves both ask here. `test/escrita.test.ts` holds the cases and that no other file reads a comma.
// ============================================================================

import { SCALE, parseDecimal } from '@tienda/money';

import { formatMXN } from '@/format/mxn';

/**
 * ⚠️ THE ONE RULE FOR A COMMA SHE TYPES (card wera-mx/pendientes#224), for every box of money or quantity, and the same as Wera
 * Cocina's: *65,50* is 65.50, *1,250.00* and *1,250,50* are a thousand and something, and *1,250*,
 * which could be either, is 1,250: `seLeyo` says so beside the box. The figure with a point and no commas, or `null` when its
 * commas are neither: never repaired. `decimales`: how many a comma may leave after it.
 */
export function sinComas(typed: string, decimales: 2 | 3): string | null {
  const figure = typed.replace(/[\s$]/g, '');
  if (!figure.includes(',')) return figure;
  const partes = /^(?:([1-9]\d{0,2}(?:,\d{3})+)(?:[.,](\d+))?|(\d*),(\d+))$/.exec(figure);
  if (partes === null) return null;
  const [, miles, trasMiles = '', entero, trasComa = ''] = partes;
  if ((miles === undefined ? trasComa : trasMiles).length > decimales) return null;
  if (miles !== undefined) return `${miles.replace(/,/g, '')}${trasMiles === '' ? '' : `.${trasMiles}`}`;
  return `${entero === '' ? '0' : entero}.${trasComa}`;
}

/**
 * A quantity's figure. ⚠️ IN KILOS AND LITRES *1,250* IS ONE AND A QUARTER, as this app has always read it and as a scale writes it:
 * read as a thousand, a sale would weigh a thousand times what she sold. Its box turns to *1.250* when she leaves it. In pieces or
 * grams it is 1,250.
 */
export function cantidadSinComas(typed: string, unitCode: string): string | null {
  const figure = typed.trim();
  if (!figure.includes(',')) return figure;
  if (/[\s$]/.test(figure)) return null;
  if (CON_DECIMALES.has(unitCode) && /^\d*,\d{1,3}$/.test(figure)) return figure.replace(/^,/, '0,').replace(',', '.');
  return sinComas(figure, 3);
}

/**
 * The units the scale shows with three decimals. ⚠️ A shown unit, as `shownUnitOf` answers it: a product priced per 250 g is shown
 * in `g` and is keyed as a count of grams.
 */
export const CON_DECIMALES: ReadonlySet<string> = new Set(['kg', 'l']);

/** What a price with a comma was read as, *$1,250.00*, or `null` with nothing to say. ⚠️ Always with its centavos: *$1,250* back at
 * her would settle nothing. */
export function seLeyo(typed: string): string | null {
  if (!typed.includes(',')) return null;
  const figure = sinComas(typed, SCALE.money);
  if (figure === null || !/^\d+(?:\.\d+)?$/.test(figure)) return null;
  try {
    const pesos = formatMXN(parseDecimal(figure, SCALE.money));
    return pesos.includes('.') ? pesos : `${pesos}.00`;
  } catch {
    // ⚠️ Asked while a screen is drawn: a figure too long to hold is no price, and never a screen that falls.
    return null;
  }
}
