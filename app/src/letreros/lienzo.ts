// ============================================================================
// WHERE A SIGN IS DRAWN AND WHAT COMES OUT OF IT. This is the phone's half: it draws none, because
// signs are the computer's (card wera-mx/pendientes#63). `lienzo.web.ts` is the other.
// ============================================================================

import type { ComoSale, Letrero, Papel } from '@/letreros/hoja';

export type Salida = 'lista' | 'fallo';

/** The hand's letters and the cow, before the first sheet. */
export function prepararLetras(): Promise<void> {
  return Promise.resolve();
}

/** One sheet on a canvas of the page, on paper of that colour. */
export function pintarHoja(_lienzo: unknown, _letreros: readonly Letrero[], _hoja: number, _como: ComoSale, _papel: Papel): void {}

/** Every sheet in a PDF, saved on the computer. */
export function guardarPdf(_letreros: readonly Letrero[], _como: ComoSale, _archivo: string): Promise<Salida> {
  return Promise.resolve('fallo');
}

/** Every sheet to the printer. */
export function imprimirHojas(_letreros: readonly Letrero[], _como: ComoSale, _titulo: string): Promise<Salida> {
  return Promise.resolve('fallo');
}
