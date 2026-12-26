// ============================================================================
// *LLEGA LLENO* — A PROPOSAL SHE CAN USE AS IT IS, PURE. Card wera-mx/pendientes#79.
//   - HER CARD, the first time only: eight stamps, a reward by her trade, two months from her last stamp;
//   - HER FIRST PROMOTION: with her card open, something free for those who hold it; without one, a day of its own —
//     and none where neither is her trade's food.
//
// ⚠️ NOTHING IS PRE-CHOSEN, STILL (the ruling of 2026-11-17): the form opens empty and the proposal sits above it,
// one tap from filling it. What it fills is hers to change, and nothing is sent before *Activar* or *Publicar
// promoción*. Once she writes or picks anything, the proposal is gone: it never overwrites her.
// ============================================================================

import { borradorDe, type Borrador as BorradorDeTarjeta } from '@/lib/tarjeta';
import { NUEVO, type Borrador as BorradorDePromocion } from '@/lib/promociones';
import { ES } from '@/strings';

/** The stamps: the middle of 4 to 12, and what the empty form's preview already draws. */
export const SELLOS_PROPUESTOS = 8;
/** Two months from her last stamp: room for somebody who comes once a week, and a card nobody uses does end. */
export const DIAS_PROPUESTOS = 60;
/** Thursday, as the database counts them (ISO). */
const JUEVES = 4;

export function tarjetaPropuesta(giro: string | null): BorradorDeTarjeta {
  const premios: Readonly<Record<string, string>> = ES.propuesta.premios;
  return {
    ...borradorDe(null),
    premio: (giro === null ? undefined : premios[giro]) ?? ES.propuesta.premio,
    sellos: SELLOS_PROPUESTOS,
    dias: DIAS_PROPUESTOS,
  };
}

/** Whether the card's form is as it opened: nothing written, nothing picked. */
export function tarjetaIntacta(b: BorradorDeTarjeta): boolean {
  const vacia = borradorDe(null);
  return (Object.keys(vacia) as (keyof BorradorDeTarjeta)[]).every((k) => b[k] === vacia[k]);
}

/** The trades whose food these two promotions are not: no *agua con tu comida* at a bakery, no *pozole* at a taquería. */
const SIN_COMIDA: readonly (string | null)[] = ['giro-cafeteria', 'giro-panaderia'];
const SIN_POZOLE: readonly (string | null)[] = [...SIN_COMIDA, 'giro-rosticeria', 'giro-taqueria', 'giro-mariscos'];

/** `null` where neither fits her trade: the form opens as always. */
export function promocionPropuesta(conTarjeta: boolean, giro: string | null): BorradorDePromocion | null {
  if ((conTarjeta ? SIN_COMIDA : SIN_POZOLE).includes(giro)) return null;
  const base = { ...NUEVO, hasta: { eleccion: 'dos' as const } };
  return conTarjeta
    ? { ...base, tipo: 'clientes', loQue: ES.promociones.ejemplos.clientes }
    : { ...base, tipo: 'dia', loQue: ES.promociones.ejemplos.dia, dias: [JUEVES] };
}

export function promocionIntacta(b: BorradorDePromocion): boolean {
  return b === NUEVO;
}
