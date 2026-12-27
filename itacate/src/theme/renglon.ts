// ============================================================================
// THE HEIGHT OF A LINE, WHOLE, AT ANY SIZE OF LETTER. Card 198, 2026-12-27.
//
// ⚠️ AN IPHONE CAN DROP THE LAST LINE OF A TEXT AT LARGE LETTERS, and say
// nothing: *Tus números* read «entregados esta semana · la anteri». The phone
// multiplies `lineHeight` by its scale (17 × 3.1 = 52.7), and where the box came
// out a fraction short the last line did not fit in it. What was SEEN is that a
// line that is a whole number of points after the scale draws every line; that
// the fraction is the cause is the likely reading, not a proven one.
// ============================================================================

/** The scale a text is really drawn at: the phone's, up to what the text allows. */
export const escalaDelTexto = (fontScale: number, hasta: number | null | undefined): number =>
  hasta === null || hasta === undefined || hasta < 1 ? fontScale : Math.min(fontScale, hasta);

/** What to ask for so that, once scaled, the line is a whole number of points, never less than what was asked. */
export const renglonEntero = (lineHeight: number, escala: number): number =>
  // The hundredth is the scale's own noise: 17 × 1.0000001 is 17, not 18.
  escala <= 0 ? lineHeight : Math.ceil(lineHeight * escala - 0.01) / escala;
