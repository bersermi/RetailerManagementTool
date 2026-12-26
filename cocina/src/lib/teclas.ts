// ============================================================================
// THE COMPUTER'S KEYBOARD ON THE COUNTER'S OWN PAD. A phone has none: this half does nothing, and
// `teclas.web.ts` listens.
// ============================================================================

/** `fn` gets each key while the pad is up, by the browser's own name, and answers whether it took it. */
export function useTeclas(_fn: (key: string) => boolean): void {}
