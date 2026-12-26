// ============================================================================
// The computer's half of `navegador.ts`.
// ============================================================================

/** Is the app a page? */
export const EN_NAVEGADOR: boolean = true;

/**
 * The page Google sends a person back to: this same address, `/auth/callback`.
 * ⚠️ Supabase's hosted redirect list must hold it. Missing, there is no error: the
 * person lands on the project's Site URL instead (`@/auth/oauth`).
 */
export const REGRESO_WEB: string | null = `${window.location.origin}/auth/callback`;
