// ============================================================================
// What only a computer's browser answers. This is the phone's half: nothing.
// `navegador.web.ts` is the computer's.
// ============================================================================

/** Is the app a page? */
export const EN_NAVEGADOR: boolean = false;

/** Is it a tab — a page that stops with no internet — and not the installed one, which keeps and sends later? */
export const EN_PESTANA: boolean = false;

/** Where Google sends a person back when the app is a page. On a phone, its own scheme (`@/auth/oauth`). */
export const REGRESO_WEB: string | null = null;
