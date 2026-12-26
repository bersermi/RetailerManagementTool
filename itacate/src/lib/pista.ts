// ============================================================================
// WHETHER *CERCA* ASKS *¿ESTÁS EN UNA COCINA?* Plan task `10.9p-iv` (card wera-mx/pendientes#16). Pure, pinned by
// `test/pista.test.ts`; drawn by `@/ui/PistaDelCartel`.
//
// An iPhone's store passes no kitchen to a new install, so who came by a poster lands on *Cerca* and the kitchen in front
// of her is nowhere. Only there, only while she has started without an account and holds no card, and until she takes it
// or puts it away. ⚠️ While her cards are still being read it is not shown: it would leave as she reaches for it.
// ============================================================================

export const PISTA_KEY = 'itacate.pista';

export interface Pista {
  readonly iphone: boolean;
  readonly sinDatos: boolean;
  readonly quitada: boolean;
  /** How many cards she holds, `null` while they are not read. */
  readonly tarjetas: number | null;
}

export function hayPista({ iphone, sinDatos, quitada, tarjetas }: Pista): boolean {
  return iphone && sinDatos && !quitada && tarjetas === 0;
}
