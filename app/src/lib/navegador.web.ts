// ============================================================================
// The computer's half of `navegador.ts`.
// ============================================================================

/** Is the app a page? */
export const EN_NAVEGADOR: boolean = true;

// ⚠️ THE OWNER'S RULING OF 2026-12-25: with no internet the tab stops and the installed one
// keeps and syncs. Which one it is, the window says; Safari on a Mac says it the second way.
const INSTALADA =
  globalThis.matchMedia?.('(display-mode: standalone)').matches === true ||
  (globalThis.navigator as { standalone?: boolean }).standalone === true;

export const EN_PESTANA: boolean = !INSTALADA;

/**
 * The page Google sends a person back to: this same address, `/auth/callback`.
 * ⚠️ Supabase's hosted redirect list must hold it. Missing, there is no error: the
 * person lands on the project's Site URL instead (`@/auth/oauth`).
 */
export const REGRESO_WEB: string | null = `${window.location.origin}/auth/callback`;
