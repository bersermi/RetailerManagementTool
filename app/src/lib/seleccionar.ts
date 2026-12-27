// ============================================================================
// A BOX WHOLE IN THE SELECTION WHEN SHE ENTERS IT, so that what she types replaces what it held.
//
// ⚠️ NOT `selectTextOnFocus` IN A TABLE WALKED WITH ENTER: in a browser that selects a moment later, and a figure
// already begun by then is selected with the rest — *300* was read as *00* (measured 2026-12-27). Here it is
// selected at once, and again after the mouse's own click only while nothing has been typed.
// ============================================================================

interface Caja {
  readonly value?: string;
  select?: () => void;
}

export function alEntrar(event: { readonly target?: unknown }): void {
  const caja = event.target as Caja | undefined;
  if (typeof caja?.select !== 'function') return;
  const antes = caja.value;
  caja.select();
  setTimeout(() => {
    if (caja.value === antes && (caja as unknown) === globalThis.document?.activeElement) caja.select?.();
  }, 0);
}
