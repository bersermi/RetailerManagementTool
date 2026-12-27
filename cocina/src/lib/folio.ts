import { readKey, writeKey, type DeviceStore } from '@/lib/store';

// ============================================================================
// THE NUMBER OF AN ORDER TAKEN WITH NO SIGNAL: this phone's letter and its count of the day, *B12*, so she has
// something to say to who is waiting. Card 140 of the board, on `0114`. With signal the database gives the next one.
//
// ⚠️ THE LETTER IS CHOSEN ONCE AND KEPT. Two phones may draw the same one: the database then keeps both orders and
// adds *-2* to the second's number, so nothing is lost. `I` and `O` are left out: they read as 1 and 0.
// `test/folio.test.ts` pins it.
// ============================================================================

export const FOLIO_KEY = 'cocina.folio';
export const LETRAS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';

/** The next one of `dia`, written down before it is said. */
export function folioSinSenal(store: DeviceStore | undefined, dia: string, azar: () => number = Math.random): string {
  let letra = '';
  let cuenta = 0;
  try {
    const guardado = JSON.parse(readKey(store, FOLIO_KEY) ?? '{}') as { letra?: unknown; dia?: unknown; cuenta?: unknown };
    if (typeof guardado.letra === 'string' && guardado.letra.length === 1 && LETRAS.includes(guardado.letra)) letra = guardado.letra;
    if (guardado.dia === dia && typeof guardado.cuenta === 'number' && Number.isInteger(guardado.cuenta)) cuenta = guardado.cuenta;
  } catch {
    // Not readable: a new letter.
  }
  if (letra === '') letra = LETRAS[Math.floor(azar() * LETRAS.length)] ?? 'A';
  cuenta = Math.min(cuenta + 1, 9999);
  writeKey(store, FOLIO_KEY, JSON.stringify({ letra, dia, cuenta }));
  return `${letra}${cuenta}`;
}
