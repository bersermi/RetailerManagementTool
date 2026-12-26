import type { Listing } from '@/api/listing';
import type { Numeros } from '@/api/numeros';
import { nuncaPublico } from '@/lib/empujones';
import { deHoy } from '@/lib/hoy';

// ============================================================================
// *TE RECOMENDAMOS HOY* — ONE COUNT OF HERS TURNED INTO ONE THING TO DO, PURE. Card wera-mx/pendientes#78.
// How many neighbours are one stamp from their reward, and *Publica hoy*: a reason to publish on a day she has not.
//   - counts only, never who; ⚠️ FROM FIVE, as her numbers are: the database hides `cards_going` under five, but of
//     five going two may be one away, so this keeps its own floor;
//   - the owner's (her numbers are, G18), while her card is open, from numbers read today;
//   - gone once she publishes, and never before her first offer: that day is the invitation's.
// Nothing new is asked of the database: it reads what *Hoy* already read.
// ============================================================================

export const DESDE_CUANTOS = 5;

export interface EntradaDeRecomendacion {
  readonly duena: boolean;
  /** Today's read, or `undefined`: a recommendation waits for it and says nothing if it failed. */
  readonly numeros: Numeros | undefined;
  readonly tarjetaAbierta: boolean;
  readonly listings: readonly Listing[] | undefined;
  readonly ahora: Date;
}

export function recomendacionDe(x: EntradaDeRecomendacion): { readonly vecinos: number } | null {
  if (!x.duena || !x.tarjetaAbierta || x.numeros === undefined || x.listings === undefined) return null;
  if (nuncaPublico(x.listings) || deHoy(x.listings, x.ahora).length > 0) return null;
  // The same count in the three periods: the cards as they are now (`0091`).
  const vecinos = x.numeros.dia.cards_one_away;
  return vecinos !== null && vecinos >= DESDE_CUANTOS ? { vecinos } : null;
}
