// ============================================================================
// WHEN A SCREEN MAY SAY *registrada*: on a phone, at once — the queue is written before the
// slide lets go (`@/lib/commitRunner`). `guardado.web.ts` is the computer's.
// ============================================================================

export function alGuardar(_id: string, hecho: () => void): void {
  hecho();
}
