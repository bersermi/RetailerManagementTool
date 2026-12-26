import type { Union } from '@/api/cuenta';
import { ES } from '@/strings';

// ============================================================================
// SAVING HER ACCOUNT, AS THE HALF THAT DECIDES. Plan task `10.9p-ii-b`. Pure: `test/guardar.test.ts`.
// ============================================================================

/** What she was doing when she saved: on *Tú*, reserving, or looking at a prize. */
export type Tras = 'tu' | 'apartar' | 'premio';
export type Modo = 'correo' | 'entrar' | 'listo' | 'sinjuntar';

/** The route's two words, read — anything else is *Tú*'s, and the form. */
export function trasDe(raw: string): Tras {
  return raw === 'apartar' || raw === 'premio' ? raw : 'tu';
}
export function modoDe(raw: string): Modo {
  return raw === 'entrar' || raw === 'listo' || raw === 'sinjuntar' ? raw : 'correo';
}

/** What a join did, a sentence each, in the order she would ask: her stamps, what they won, what she can claim, her kitchens. */
export function resumenDe(union: Union): readonly string[] {
  const { unidas } = ES.guardar;
  return [
    ...(union.stamps > 0 ? [unidas.sellos(union.stamps)] : []),
    ...(union.won > 0 ? [unidas.ganaste(union.won)] : []),
    // What she just won is said above: this line is for prizes she held already.
    ...(union.prizes > union.won ? [unidas.premios(union.prizes)] : []),
    ...(union.follows > 0 ? [unidas.siguiendo] : []),
    unidas.todo,
  ];
}

/**
 * She wanted a plate, and went to save her account first: what *Apartar* does once she is back. `espera` while what is
 * hers is still being read — another account may hold this very plate already, or be at its limit; `abre` when she can;
 * `deja` when the page has something else to say to her, or she came back without saving.
 */
export function alVolver(quiere: boolean, sinDatos: boolean, pie: string | null): 'espera' | 'abre' | 'deja' {
  if (!quiere || sinDatos) return 'deja';
  if (pie === 'cargando') return 'espera';
  return pie === 'apartar' ? 'abre' : 'deja';
}
