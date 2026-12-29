import { TINTA, type Lienzo } from '@/lib/dibujo';

// ============================================================================
// A TICKET AS A THERMAL PRINTER TAKES IT: the sheet drawn by `@/lib/dibujo`, point by point, in ESC/POS. Card
// wera-mx/pendientes#175. `test/escpos.test.ts` reads it back.
//
// ⚠️ A PICTURE AND NOT LETTERS: each cheap printer has its own table of accents, and most lack some. Drawn here, *Ñ*, *é*
// and *½* come out of any of them as they do in the ticket she sends.
// ⚠️ IT ASKS NOTHING BACK, and most of these printers answer nothing: that the paper came out, only she sees.
// ⚠️ No cut is asked for: a 58 mm printer has no blade, and some print the order's letters instead.
// ============================================================================

const ESC = 0x1b;
const GS = 0x1d;

/** Rows in one order (`GS v 0`). A whole ticket in one overflows the memory of the small ones. */
const FILAS_POR_FAJA = 128;
/** Blank lines at the end, so the last words pass the edge she tears on. */
const AL_FINAL = 4;
/** From here up a point is burnt: half ink, as the edge of a letter is softened in sixteen tones. */
const QUEMA = (TINTA + 1) / 2;

export function escposDe(l: Lienzo): Uint8Array<ArrayBuffer> {
  const porFila = Math.ceil(l.ancho / 8);
  const sale: number[] = [ESC, 0x40];
  for (let desde = 0; desde < l.alto; desde += FILAS_POR_FAJA) {
    const filas = Math.min(FILAS_POR_FAJA, l.alto - desde);
    sale.push(GS, 0x76, 0x30, 0, porFila & 255, porFila >> 8, filas & 255, filas >> 8);
    for (let y = desde; y < desde + filas; y += 1) {
      for (let i = 0; i < porFila; i += 1) {
        let byte = 0;
        for (let bit = 0; bit < 8; bit += 1) {
          const x = i * 8 + bit;
          if (x < l.ancho && l.puntos[y * l.ancho + x]! >= QUEMA) byte |= 128 >> bit;
        }
        sale.push(byte);
      }
    }
  }
  sale.push(ESC, 0x64, AL_FINAL);
  return Uint8Array.from(sale);
}

// ---- how fast it is sent ----

/**
 * ⚠️ NOT MEASURED ON A PRINTER YET (written 2026-12-29, before one was here). They print about 50 mm a second, eight
 * rows to the millimetre and 48 bytes to the row: some 19 KB. Sent faster, one that says nothing of being full loses rows.
 */
export const TROZO = 1024;
export const PAUSA_MS = 50;
/** What it may still hold when the last byte leaves. ⚠️ Hung up on before, some throw away what they had not printed. */
const GUARDA = 32 * 1024;

export const esperaDe = (bytes: number): number => 500 + Math.round((Math.min(bytes, GUARDA) / TROZO) * PAUSA_MS);
