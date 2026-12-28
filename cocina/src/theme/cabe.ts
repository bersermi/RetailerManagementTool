// ============================================================================
// HOW LARGE A WORD MAY GET BEFORE IT BREAKS. Card 211, 2026-12-27.
//
// ⚠️ A PHONE AT ITS LARGEST LETTERS BREAKS A WORD THAT DOES NOT FIT ITS LINE
// anywhere: *Transferencia* read «Transferenci / a», and a day's total «$4,128»
// with «.34» under it, which reads as another figure. Words still wrap; one word,
// or one figure, stops growing where a phone 360 wide would cut it.
// ============================================================================

/** What a line has on the narrowest phone we draw for, inside a sheet or a chip. */
const RENGLON = 280;

/** How wide a letter is against its size: the phone's own, semibold; and Archivo Condensed's figures. */
export const ANCHO_DE_LETRA = 0.6;
export const ANCHO_DE_CIFRA = 0.5;

/** The most this text may grow with the phone's letters, never under its own size. */
export function hastaDondeCabe(texto: string, fontSize: number, ancho: number, tope = Infinity): number | undefined {
  const larga = Math.max(1, ...texto.split(/\s+/).map((palabra) => palabra.length));
  const cabe = Math.max(1, Math.min(tope, RENGLON / (larga * fontSize * ancho)));
  // Nothing to hold back: no phone's letters go past this.
  return cabe >= 4 ? undefined : cabe;
}
