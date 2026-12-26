// ============================================================================
// The computer's half of `atras.ts`.
// ============================================================================

/** What closes the thing on top, on a computer: Escape. The phone's half is `atras.ts`. */
export function alVolver(fn: () => boolean): { remove(): void } {
  const tecla = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.defaultPrevented && fn()) event.preventDefault();
  };
  window.addEventListener('keydown', tecla);
  return { remove: () => window.removeEventListener('keydown', tecla) };
}
