import { SCALE, parseDecimal } from '@tienda/money';

import { formatMXN } from '@/format/mxn';

/**
 * ⚠️ THE ONE RULE FOR A COMMA SHE TYPES, for every box of money or quantity: *65,50* is 65.50, *1,250.00* and *1,250,50* are a
 * thousand and something, and *1,250*, which could be either, is 1,250: `seLeyo` says so beside the box. ⚠️ BUT IN KILOS AND LITRES (`enPeso`) *1,250* is 1.250, as a scale writes it
 * and as Wera Tienda reads it: a thousand kilos would be taken off for one. The figure with a point and
 * no commas, or `null` when its commas are neither: never repaired. `decimales`: how many a comma may leave after it.
 */
export function sinComas(typed: string, decimales: 2 | 3, enPeso = false): string | null {
  const figure = typed.replace(/[\s$]/g, '');
  if (!figure.includes(',')) return figure;
  if (enPeso && /^\d{1,3},\d{3}$/.test(figure)) return figure.replace(',', '.');
  const partes = /^(?:([1-9]\d{0,2}(?:,\d{3})+)(?:[.,](\d+))?|(\d*),(\d+))$/.exec(figure);
  if (partes === null) return null;
  const [, miles, trasMiles = '', entero, trasComa = ''] = partes;
  if ((miles === undefined ? trasComa : trasMiles).length > decimales) return null;
  if (miles !== undefined) return `${miles.replace(/,/g, '')}${trasMiles === '' ? '' : `.${trasMiles}`}`;
  return `${entero === '' ? '0' : entero}.${trasComa}`;
}

/** What a box holds: money, a quantity, or one in kilos or litres. */
export type Mide = 'pesos' | 'cantidad' | 'peso';

/** What a box with a comma was read as, *$1,250.00* or *1250*, or `null` with nothing to say. ⚠️ Always with its centavos, and a
 * quantity with no comma: *$1,250* back at her would settle nothing. */
export function seLeyo(typed: string, que: Mide): string | null {
  if (!typed.includes(',')) return null;
  const figure = sinComas(typed, que === 'pesos' ? 2 : 3, que === 'peso');
  if (figure === null || !/^\d+(?:\.\d+)?$/.test(figure)) return null;
  if (que !== 'pesos') return String(Number(figure));
  const pesos = formatMXN(parseDecimal(figure, SCALE.money));
  return pesos.includes('.') ? pesos : `${pesos}.00`;
}
